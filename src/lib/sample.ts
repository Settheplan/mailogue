/** Вымышленная переписка для кнопки «Посмотреть пример» */
interface SampleMail {
  own: boolean;
  date: string;
  subject: string;
  body: string;
  attachment?: { name: string; text: string };
}

const SAMPLES: Record<'ru' | 'en', { me: string; other: string; mails: SampleMail[] }> = {
  ru: {
    me: 'Алексей Примеров',
    other: 'Нина Образцова',
    mails: [
      { own: true, date: '02 Nov 2026 10:15:00 +0200', subject: 'Ремонт кофемашины', body: 'Здравствуйте, Нина!\n\nКофемашина не включается со вчерашнего дня. Можно ли починить её по гарантии?\n\nАлексей' },
      { own: false, date: '02 Nov 2026 14:40:00 +0200', subject: 'Re: Ремонт кофемашины', body: 'Добрый день, Алексей!\n\nДа, гарантия действует до марта. Когда вам удобно принять мастера: в среду или в четверг?\n\nНина\n\n> Кофемашина не включается со вчерашнего дня.\n> Можно ли починить её по гарантии?' },
      { own: true, date: '02 Nov 2026 15:05:00 +0200', subject: 'Re: Ремонт кофемашины', body: 'В среду после 12:00, пожалуйста.' },
      { own: false, date: '03 Nov 2026 09:20:00 +0200', subject: 'Re: Ремонт кофемашины', body: 'Записала вас на среду, 13:00. Памятка во вложении.\n\nНина\n\nОтписаться от уведомлений: https://example.com/unsubscribe?id=1', attachment: { name: 'Памятка.txt', text: 'Подготовьте чек и отключите машину от сети.' } },
    ],
  },
  en: {
    me: 'Alex Sample',
    other: 'Nora Example',
    mails: [
      { own: true, date: '02 Nov 2026 10:15:00 +0200', subject: 'Coffee machine repair', body: 'Hello Nora,\n\nThe coffee machine has not turned on since yesterday. Can it be repaired under warranty?\n\nAlex' },
      { own: false, date: '02 Nov 2026 14:40:00 +0200', subject: 'Re: Coffee machine repair', body: 'Hi Alex,\n\nYes, the warranty runs until March. Would Wednesday or Thursday suit you for a visit?\n\nNora\n\n> The coffee machine has not turned on since yesterday.\n> Can it be repaired under warranty?' },
      { own: true, date: '02 Nov 2026 15:05:00 +0200', subject: 'Re: Coffee machine repair', body: 'Wednesday after 12:00, please.' },
      { own: false, date: '03 Nov 2026 09:20:00 +0200', subject: 'Re: Coffee machine repair', body: 'You are booked for Wednesday at 13:00. The checklist is attached.\n\nNora\n\nUnsubscribe from notifications: https://example.com/unsubscribe?id=1', attachment: { name: 'Checklist.txt', text: 'Have the receipt ready and unplug the machine.' } },
    ],
  },
};

export function sampleFiles(lang: 'ru' | 'en'): File[] {
  const { me, other, mails } = SAMPLES[lang];
  const mine = `"${me}" <alex@example.com>`;
  const theirs = `"${other}" <nora@example.org>`;
  return mails.map((m, i) => {
    const text = `Content-Type: text/plain; charset=utf-8\n\n${m.body}\n`;
    const att = m.attachment;
    const content = att
      ? `Content-Type: multipart/mixed; boundary=sample\n\n--sample\n${text}\n--sample\nContent-Type: text/plain; charset=utf-8\nContent-Disposition: attachment; filename="${att.name}"\n\n${att.text}\n--sample--\n`
      : text;
    const eml =
      `Delivered-To: alex@example.com\nDate: ${m.date}\nFrom: ${m.own ? mine : theirs}\nTo: ${m.own ? theirs : mine}\n` +
      `Subject: ${m.subject}\nMessage-ID: <sample-${i}@example.com>\nMIME-Version: 1.0\n${content}`;
    return new File([eml], `sample-${i}.eml`);
  });
}
