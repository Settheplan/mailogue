import { Conversation, Message } from '@/types';
import { extractEmails } from '@/lib/conversations';

const REPLY_PREFIX = /^\s*(?:re|fw|fwd|aw|wg|sv|vs|ответ|отв|т|пп|прв|отпр)\s*(?:\[\d+\])?\s*:\s*/i;
const TAG_PREFIX = /^\s*\[[^\]]{1,40}\]\s*/; // [Список] или [ABC-123]
const TICKET_PREFIX = /^\s*[A-Z][A-Z0-9]{1,9}-\d+[\s:]+/; // ABC-123 Тема

/** Тема без Re:/Fwd: — для показа */
export function displaySubject(subject: string): string {
  let s = subject;
  while (REPLY_PREFIX.test(s)) s = s.replace(REPLY_PREFIX, '');
  return s.trim();
}

/** Тема без Re:/Fwd:, тегов и номеров заявок — для сравнения */
export function normalizeSubject(subject: string): string {
  let s = subject;
  let before = '';
  while (s !== before) {
    before = s;
    s = s.replace(REPLY_PREFIX, '').replace(TAG_PREFIX, '').replace(TICKET_PREFIX, '');
  }
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

function refIds(m: Message): string[] {
  const raw = `${m.headers?.references || ''} ${m.headers?.inReplyTo || ''}`;
  return raw.split(/[\s,<>]+/).filter(Boolean);
}

function addresses(m: Message): string[] {
  const h = m.headers || {};
  const all = [m.sender.email, ...extractEmails([h.to, h.cc, h.replyTo].filter(Boolean).join(','))];
  return Array.from(new Set(all));
}

/**
 * Одна ли это цепочка:
 * 1) письма связаны через Message-ID / References / In-Reply-To;
 * 2) либо совпадает тема и есть минимум два общих адреса (From, To, Cc, Reply-To).
 *    Одного мало: это обычно владелец ящика, он есть во всех письмах.
 */
export function sameThread(a: Message, b: Message): boolean {
  const ra = refIds(a);
  const rb = refIds(b);
  if (ra.indexOf(b.messageId) !== -1 || rb.indexOf(a.messageId) !== -1) return true;
  if (ra.some(id => rb.indexOf(id) !== -1)) return true;

  const subject = normalizeSubject(a.subject);
  if (!subject || subject !== normalizeSubject(b.subject)) return false;
  const aa = addresses(a);
  const ab = addresses(b);
  const common = aa.filter(x => ab.indexOf(x) !== -1).length;
  return common >= Math.min(2, aa.length, ab.length);
}

/** Делит письма на цепочки, порядок — по дате первого письма */
export function groupByThread(messages: Message[]): Message[][] {
  let groups: Message[][] = [];
  for (const msg of messages) {
    const linked = groups.filter(g => g.some(m => sameThread(m, msg)));
    const rest = groups.filter(g => linked.indexOf(g) === -1);
    groups = [...rest, ([] as Message[]).concat(...linked, [msg])];
  }
  groups.forEach(g => g.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()));
  return groups.sort((a, b) => a[0].timestamp.getTime() - b[0].timestamp.getTime());
}

/** Существующий чат для группы писем; null, если его нет или подходит несколько */
export function matchConversation(convs: Conversation[], group: Message[]): Conversation | null {
  const found = convs.filter(c => c.messages.some(m => group.some(g => sameThread(m, g))));
  return found.length === 1 ? found[0] : null;
}
