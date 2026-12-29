/**
 * Отделяет основной текст письма от цитат, подвалов рассылок и служебных ссылок.
 * Ничего не выбрасывается: всё убранное возвращается в hidden.
 */
export interface CleanResult {
  body: string;
  hidden: string;
}

const URL_RE = /https?:\/\/\S+/i;

// Строка-маркер «пишите ответ выше этой линии» (Jira: —-—-—-—, Zendesk: ##- ... -##)
const REPLY_MARKER = /^\s*(?:[—–-]{5,}|##-.*-##)\s*$/;

const QUOTE_START: RegExp[] = [
  /^>\s?/,
  /^--\s*$/,
  /^-{3,}\s*(Original Message|Оригинальное сообщение|Исходное сообщение)/i,
  /^[а-яА-Я]{2,4},\s+\d{1,2}\s+[а-яА-Яa-zA-Z]+\.*\s+\d{4}\s+г\.\s+в\s+\d{1,2}:\d{2},/,
  /^On\s+\w{3},\s+(\w{3}\s+\d{1,2}|\d{1,2}\s+\w{3}),?\s+\d{4}\s+at\s+/,
  /^\d{1,2}[./-]\d{1,2}[./-]\d{4}\s+\d{1,2}:\d{2}\s+\S+.*\s(wrote|kirjutas|schrieb|écrit|escribió)/i,
  /^(Am|Le|El)\s+\d{1,2}[./-]\d{1,2}[./-]\d{4}/,
  /^_{10,}\s*$/,
  /^From:\s/,
];

// Ссылка на заявку из уведомления Jira Service Management. От языка письма не зависит:
// всё, что ниже неё, — подвал. Обычная ссылка на заявку без токена сюда не попадает.
const SERVICE_DESK_LINK =
  /\/servicedesk\/customer\/portal\/\S*(?:[?&]token=|[?&]jwt=|sda_source=notification)/i;

const UNSUBSCRIBE_URL = /https?:\/\/\S*(unsubscribe|opt-?out|email-?preferences|list-manage)/i;
const UNSUBSCRIBE_TEXT =
  /(unsubscribe|manage (your )?(email )?(preferences|notifications)|view (this email )?in (your )?browser|отписаться|отказаться от (рассылки|подписки)|открыть в браузере|loobu (uudiskirjast|tellimusest))/i;

const SEPARATOR = /^\s*[-_=*—–]{5,}\s*$/;

function isFooterLink(lines: string[], i: number): boolean {
  const line = lines[i];
  if (UNSUBSCRIBE_URL.test(line)) return true;
  if (!UNSUBSCRIBE_TEXT.test(line)) return false;
  // Слово «unsubscribe» в обычной фразе не считаем: рядом должна быть ссылка
  return URL_RE.test(line) || (line.trim().length < 80 && URL_RE.test(lines[i + 1] || ''));
}

/** Сноски вида «-----\n[1] https://...» и метки [1] в тексте */
function extractFootnotes(lines: string[]): { lines: string[]; notes: string[] } {
  const isNote = (s: string) => /^\s*\[\d+\]:?\s*https?:\/\/\S+\s*$/.test(s);
  let start = lines.length;
  while (start > 0 && (isNote(lines[start - 1]) || !lines[start - 1].trim())) start--;
  const notes = lines.slice(start).filter(isNote);
  if (!notes.length) return { lines, notes: [] };

  if (start > 0 && SEPARATOR.test(lines[start - 1])) start--;
  let text = lines.slice(0, start).join('\n');
  notes.forEach(n => {
    const id = n.match(/\[\d+\]/)![0];
    text = text.split(id).join('');
  });
  return { lines: text.split('\n'), notes };
}

export function cleanBody(raw: string): CleanResult {
  const source = raw.replace(/\r\n?/g, '\n').trim();
  let lines = source.split('\n');
  const hidden: string[] = [];

  if (REPLY_MARKER.test(lines[0])) lines = lines.slice(1);

  // Режем по самой ранней границе: цитата или подвал
  let cut = lines.length;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (
      QUOTE_START.some(re => re.test(line)) ||
      (URL_RE.test(line) && SERVICE_DESK_LINK.test(line)) ||
      // Ссылка на отписку считается подвалом только в нижней половине письма
      (i >= lines.length / 2 && isFooterLink(lines, i))
    ) {
      cut = i;
      break;
    }
  }
  const tail = lines.slice(cut).join('\n').trim();
  const foot = extractFootnotes(lines.slice(0, cut));
  lines = foot.lines;

  // Висящие разделители перед подвалом
  while (lines.length && (!lines[lines.length - 1].trim() || SEPARATOR.test(lines[lines.length - 1]))) {
    lines.pop();
  }

  const body = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  // Весь текст оказался «служебным» (например, ответ под цитатой) — показываем как есть
  if (!body) return { body: source, hidden: '' };

  if (foot.notes.length) hidden.push(foot.notes.join('\n'));
  if (tail) hidden.push(tail);
  return { body, hidden: hidden.join('\n\n') };
}
