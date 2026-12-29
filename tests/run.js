// Запуск: npm test
const assert = require('assert');
const fs = require('fs');
const path = require('path');
require('./load-ts');

// В старых версиях Node нет класса File: хватает имени, размера и содержимого
class FakeFile {
  constructor(parts, name) {
    this.data = Buffer.concat(parts.map(p => Buffer.from(p)));
    this.name = name;
    this.size = this.data.length;
  }
  async arrayBuffer() {
    return this.data.buffer.slice(this.data.byteOffset, this.data.byteOffset + this.data.length);
  }
}
global.File = FakeFile;

const { parseEmailFile } = require('@/lib/parser');
const { cleanBody } = require('@/lib/clean-body');
const { groupByThread, normalizeSubject, matchConversation } = require('@/lib/threads');
const { buildConversation } = require('@/lib/conversations');
const { detectOwner } = require('@/lib/owner');
const { sampleFiles } = require('@/lib/sample');

const parse = (...parts) => parseEmailFile(new FakeFile(parts, 'mail.eml'));
const mail = ({ from = 'anna@example.com', to = 'boris@example.org', subject = 'Hello', date = '1 Nov 2026 10:00:00 +0000', extra = '', body = 'Text' } = {}) =>
  parse(`From: ${from}\nTo: ${to}\nSubject: ${subject}\n${date ? `Date: ${date}\n` : ''}${extra}\n${body}\n`);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ---------- Разбор .eml ----------

test('eml: отправитель, дата, тема и текст', async () => {
  const m = await mail({ from: '"Anna, Sales" <Anna@Example.com>', date: 'Thu, 19 Nov 2026 14:13:16 +0200' });
  assert.strictEqual(m.sender.name, 'Anna, Sales');
  assert.strictEqual(m.sender.email, 'anna@example.com');
  assert.strictEqual(m.timestamp.toISOString(), '2026-11-19T12:13:16.000Z');
  assert.strictEqual(m.subject, 'Hello');
  assert.strictEqual(m.body, 'Text');
});

test('eml: буква в теме разрезана между двумя закодированными словами', async () => {
  const m = await mail({ subject: '=?UTF-8?B?0J/RgNC=?= =?UTF-8?B?uNCy0LXRgg==?=' });
  assert.strictEqual(m.subject, 'Привет');
});

test('eml: кодировка windows-1251', async () => {
  const m = await parse(
    'From: a@example.com\nSubject: s\nContent-Type: text/plain; charset=windows-1251\n\n',
    Buffer.from([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2])
  );
  assert.strictEqual(m.body, 'Привет');
});

test('eml: ссылка с «=12» не портится, если кодировка не указана', async () => {
  const m = await mail({ body: 'https://example.com/?id=12AB' });
  assert.strictEqual(m.body, 'https://example.com/?id=12AB');
});

test('eml: вложение сохраняется байт в байт, русское имя файла читается', async () => {
  const bytes = Buffer.from([0, 255, 254, 128, 37, 80, 13, 10, 200, 1]);
  const m = await mail({
    extra: 'Content-Type: multipart/mixed; boundary=ab\n',
    body:
      '--ab\nContent-Type: multipart/alternative; boundary=ab1\n\n--ab1\nContent-Type: text/html; charset=utf-8\n\n' +
      '<style>x{}</style><div>Раз &amp; два</div><div><br></div><p>Три&#8211;4</p>\n--ab1--\n' +
      "--ab\nContent-Type: application/pdf\nContent-Disposition: attachment; filename*0*=UTF-8''%D0%9F; filename*1*=%D1%80.pdf\n" +
      `Content-Transfer-Encoding: base64\n\n${bytes.toString('base64')}\n--ab--`,
  });
  assert.strictEqual(m.body, 'Раз & два\n\nТри–4');
  assert.strictEqual(m.attachments.length, 1);
  assert.strictEqual(m.attachments[0].filename, 'Пр.pdf');
  assert.strictEqual(m.attachments[0].content, bytes.toString('base64'));
});

test('eml: письмо без даты помечается', async () => {
  assert.strictEqual((await mail({ date: '' })).dateMissing, true);
  assert.strictEqual((await mail()).dateMissing, false);
});

test('файл, который не является письмом, отклоняется', async () => {
  await assert.rejects(parse('просто текст'));
  await assert.rejects(parse(''));
});

// ---------- Разбор .msg ----------

const MSG = path.join(__dirname, 'fixtures', 'outlook.msg');

test('msg: поля, вложения и адрес отправителя', async () => {
  const m = await parse(fs.readFileSync(MSG));
  assert.strictEqual(m.sender.name, 'Нина Образцова');
  assert.strictEqual(m.sender.email, 'nora@example.org');
  assert.strictEqual(m.subject, 'Re: Тема письма');
  assert.strictEqual(m.timestamp.toISOString(), '2026-11-20T08:30:00.000Z');
  assert.strictEqual(m.body, 'Привет!\n\nОтвет из Outlook.');
  assert.deepStrictEqual(m.attachments.map(a => a.filename), ['Отчёт.pdf', 'Вложенное письмо']);
  const expected = Buffer.concat(Array(20).fill(Buffer.from(Array.from({ length: 256 }, (_, i) => i))));
  assert.strictEqual(m.attachments[0].content, expected.toString('base64'));
});

test('msg и eml соединяются в одну цепочку', async () => {
  const reply = await parse(fs.readFileSync(MSG));
  const first = await mail({ from: 'alex@example.com', to: 'nora@example.org', subject: 'Другая тема', extra: 'Message-ID: <m1@example.com>\n' });
  assert.strictEqual(groupByThread([reply, first]).length, 1);
});

test('msg: обрезанный файл отклоняется, а не зависает', async () => {
  const file = fs.readFileSync(MSG);
  await assert.rejects(parse(file.subarray(0, 600)));
  await assert.rejects(parse(file.subarray(0, 100)));
});

// ---------- Очистка текста ----------

test('цитата ответа скрывается, но не теряется', () => {
  for (const quote of [
    'On Thu, Nov 19, 2026 at 1:00 PM Anna wrote:\n> old',
    'чт, 19 нояб. 2026 г. в 07:01, Anna <a@example.com>:\n> old',
    '> old',
  ]) {
    const r = cleanBody(`Ответ\n\n${quote}`);
    assert.strictEqual(r.body, 'Ответ');
    assert.strictEqual(r.hidden, quote);
  }
});

test('подвал Jira и сноски со ссылками скрываются', () => {
  const r = cleanBody(
    '—-—-—-—\n\n[1]plan.rtf\n\nPlease see the plan.\n' +
    `${'-'.repeat(60)}\n[1] https://example.atlassian.net/file?jwt=abc\n\n\n` +
    'Kuva taotlus: https://example.atlassian.net/servicedesk/customer/portal/1/ABC-1?token=abc\n\nFooter'
  );
  assert.strictEqual(r.body, 'plan.rtf\n\nPlease see the plan.');
  assert.ok(r.hidden.includes('jwt=abc') && r.hidden.includes('Footer'));
});

test('подвал рассылки со ссылкой на отписку скрывается', () => {
  assert.strictEqual(cleanBody('News\n\ntext\n\nUnsubscribe: https://example.com/unsubscribe?u=1\n(c) X').body, 'News\n\ntext');
});

test('обычные ссылки и слова остаются в тексте', () => {
  for (const text of [
    'Смотри документ:\nhttps://docs.example.com/a',
    'Our unsubscribe page is broken, fix please',
    'See https://example.atlassian.net/servicedesk/customer/portal/10/ABC-1 please\nThanks',
    'Список [1] важен\nконец',
  ]) {
    assert.deepStrictEqual(cleanBody(text), { body: text, hidden: '' });
  }
});

// ---------- Цепочки и «мои письма» ----------

test('тема сравнивается без Re:, Fwd: и номера заявки', () => {
  assert.strictEqual(normalizeSubject('Re: FW: ABC-123 Study  plan'), 'study plan');
  assert.strictEqual(normalizeSubject('Отв: [ABC-1] Study plan'), 'study plan');
});

test('разные темы — разные цепочки, ответ попадает в свою', async () => {
  const a = await mail({ subject: 'Plan' });
  const b = await mail({ subject: 'Invoice' });
  const reply = await mail({ from: 'boris@example.org', to: 'anna@example.com', subject: 'Re: Plan', date: '2 Nov 2026 10:00:00 +0000' });
  assert.deepStrictEqual(groupByThread([reply, b, a]).map(g => g.length).sort(), [1, 2]);
  const chats = [buildConversation([a]), buildConversation([b])];
  assert.strictEqual(matchConversation(chats, [reply]), chats[0]);
});

test('одинаковая тема от разных людей не склеивается', async () => {
  const a = await mail({ from: 'anna@example.com', to: 'me@example.net' });
  const b = await mail({ from: 'boris@example.org', to: 'me@example.net' });
  assert.strictEqual(groupByThread([a, b]).length, 2);
});

test('чат выстраивается по датам', async () => {
  const late = await mail({ date: '5 Nov 2026 10:00:00 +0000', body: 'late' });
  const early = await mail({ date: '1 Nov 2026 10:00:00 +0000', body: 'early' });
  assert.deepStrictEqual(buildConversation([late, early]).messages.map(m => m.body), ['early', 'late']);
});

test('владелец ящика определяется по Delivered-To', async () => {
  const mails = [
    await mail({ extra: 'Delivered-To: boris@example.org\n' }),
    await mail({ subject: 'Two', extra: 'Delivered-To: boris@example.org\n' }),
  ];
  assert.strictEqual(detectOwner(mails), 'boris@example.org');
});

test('встроенный пример открывается на обоих языках', async () => {
  for (const lang of ['ru', 'en']) {
    const mails = await Promise.all(sampleFiles(lang).map(parseEmailFile));
    assert.strictEqual(mails.length, 4);
    assert.strictEqual(groupByThread(mails).length, 1);
    assert.strictEqual(detectOwner(mails), 'alex@example.com');
  }
});

(async () => {
  let failed = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  ok    ${name}`);
    } catch (e) {
      failed++;
      console.log(`  FAIL  ${name}\n${String(e.message).replace(/^/gm, '        ')}`);
    }
  }
  console.log(`\nПройдено: ${tests.length - failed} из ${tests.length}`);
  process.exitCode = failed ? 1 : 0;
})();
