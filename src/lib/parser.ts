import { Attachment, Message, MessageHeaders } from '@/types';
import { isCfb } from '@/lib/cfb';
import { cleanBody } from '@/lib/clean-body';
import { parseMsg } from '@/lib/msg-parser';
import { stripHtml } from '@/lib/utils';

/*
 * Файл читается как «бинарная строка» (1 символ = 1 байт). Текст декодируется
 * в самом конце, по charset конкретной части, а вложения остаются нетронутыми.
 */

const generateColor = (email: string): string => {
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    hash = email.charCodeAt(i) + ((hash << 5) - hash);
  }
  return `hsl(${Math.abs(hash) % 360}, 65%, 88%)`;
};

export function bytesToBinary(bytes: Uint8Array): string {
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 0x8000) {
    chunks.push(String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000))));
  }
  return chunks.join('');
}

export function decodeText(binary: string, charset: string): string {
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  const declared = charset.toLowerCase();
  const first = !declared || declared === 'us-ascii' ? 'utf-8' : declared;
  for (const cs of [first, 'utf-8']) {
    try {
      return fixMojibake(new TextDecoder(cs, { fatal: true }).decode(bytes));
    } catch {
      // неизвестная кодировка или неверные байты — пробуем следующую
    }
  }
  return new TextDecoder('windows-1251').decode(bytes);
}

/** Исправляет UTF-8, который почтовый клиент ошибочно сохранил дважды */
function fixMojibake(text: string): string {
  if (!/â€|Ã.|Â./.test(text)) return text;

  // Windows-1252 → byte (только нестандартные позиции 0x80–0x9F)
  const cp1252: Record<number, number> = {
    0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84,
    0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88,
    0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C,
    0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93,
    0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B,
    0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F,
  };
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0xFF) bytes.push(code);
    else if (cp1252[code]) bytes.push(cp1252[code]);
    else return text; // Неизвестный символ — не double-encoding
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
  } catch {
    return text;
  }
}

function safeAtob(data: string): string {
  const clean = data.replace(/[^A-Za-z0-9+/]/g, '');
  try {
    return atob(clean.length % 4 === 1 ? clean.slice(0, -1) : clean);
  } catch {
    return '';
  }
}

function decodeQP(data: string): string {
  return data
    .replace(/[ \t]*=[ \t]*\r?\n/g, '')
    .replace(/=([0-9A-Fa-f]{2})/g, (_: string, h: string) => String.fromCharCode(parseInt(h, 16)));
}

/** Снимает Content-Transfer-Encoding, возвращает байты бинарной строкой */
function decodeTransfer(data: string, encoding: string): string {
  if (encoding === 'base64') return safeAtob(data);
  // Без указанной кодировки QP узнаём по мягким переносам или байтам вида =D0=9F.
  // Одного «=12» мало: так выглядят параметры обычных ссылок.
  const looksQP = !encoding && /=\r?\n|(?:=[89A-F][0-9A-F]){2}/.test(data);
  return encoding === 'quoted-printable' || looksQP ? decodeQP(data) : data;
}

/** RFC 2047: =?charset?B|Q?...?= */
function decodeHeader(value: string): string {
  return value.replace(
    /=\?[^?\s]+\?[BbQq]\?[^?]*\?=(?:\s*=\?[^?\s]+\?[BbQq]\?[^?]*\?=)*/g,
    (run: string) => {
      // Символ может быть разрезан между соседними словами, поэтому сначала склеиваем байты
      const words: { charset: string; bytes: string }[] = [];
      run.replace(/=\?([^?\s]+)\?([BbQq])\?([^?]*)\?=/g, (_: string, cs: string, enc: string, data: string) => {
        const charset = cs.split('*')[0].toLowerCase();
        const bytes = enc.toUpperCase() === 'B' ? safeAtob(data) : decodeQP(data.replace(/_/g, ' '));
        const last = words[words.length - 1];
        if (last && last.charset === charset) last.bytes += bytes;
        else words.push({ charset, bytes });
        return '';
      });
      return words.map(w => decodeText(w.bytes, w.charset)).join('');
    }
  );
}

export function parseHeaders(block: string): Record<string, string> {
  const headers: Record<string, string> = {};
  let currentKey = '';
  for (const line of decodeText(block, '').split(/\r?\n/)) {
    if (/^[ \t]/.test(line)) {
      if (currentKey) headers[currentKey] += ' ' + line.trim();
    } else {
      const idx = line.indexOf(':');
      if (idx > 0) {
        currentKey = line.slice(0, idx).trim().toLowerCase();
        headers[currentKey] = line.slice(idx + 1).trim();
      }
    }
  }
  return headers;
}

function splitHeaders(raw: string): { headers: Record<string, string>; body: string } {
  if (/^\r?\n/.test(raw)) return { headers: {}, body: raw.replace(/^\r?\n/, '') };
  const m = raw.match(/\r?\n\r?\n/);
  if (!m || m.index === undefined) return { headers: parseHeaders(raw), body: '' };
  return { headers: parseHeaders(raw.slice(0, m.index)), body: raw.slice(m.index + m[0].length) };
}

function getParam(header: string, name: string): string {
  const m = header.match(new RegExp(`(?:^|[;\\s])${name}\\s*=\\s*(?:"([^"]*)"|([^;\\s]+))`, 'i'));
  return m ? m[1] || m[2] || '' : '';
}

function getFilename(disposition: string, contentType: string): string {
  // RFC 2231: filename*=UTF-8''%D0%9F..., в том числе по частям filename*0*=...
  const ext = getParam(disposition, 'filename\\*(?:0\\*?)?');
  if (ext) {
    let value = ext;
    for (let i = 1; ; i++) {
      const next = getParam(disposition, `filename\\*${i}\\*?`);
      if (!next) break;
      value += next;
    }
    const m = value.match(/^([^']*)'[^']*'([\s\S]*)$/);
    const data = (m ? m[2] : value).replace(/%([0-9A-Fa-f]{2})/g, (_: string, h: string) =>
      String.fromCharCode(parseInt(h, 16))
    );
    return decodeText(data, m ? m[1] : '');
  }
  const plain = getParam(disposition, 'filename') || getParam(contentType, 'name');
  return decodeHeader(plain);
}

export function parseAddress(value: string): { name: string; address: string } {
  const match = value.match(/^\s*"?(.*?)"?\s*<([^>]+)>/);
  if (match) {
    return { name: decodeHeader(match[1]).trim(), address: match[2].trim().toLowerCase() };
  }
  return { name: '', address: value.trim().toLowerCase() };
}

function splitMultipart(body: string, boundary: string): string[] {
  const esc = boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const close = body.search(new RegExp(`(?:^|\\n)--${esc}--[ \\t]*(?:\\r?\\n|$)`));
  const content = close === -1 ? body : body.slice(0, close).replace(/\r$/, '');
  return content.split(new RegExp(`(?:^|\\r?\\n)--${esc}[ \\t]*(?:\\r?\\n|$)`)).slice(1);
}

interface Content {
  text: string;
  html: string;
  attachments: Attachment[];
}

// Встроенные картинки меньше этого размера — иконки и пиксели слежения, а не вложения
const ICON_MAX_BYTES = 2048;
export const isInlineIcon = (mimeType: string, size: number) =>
  mimeType.startsWith('image/') && size < ICON_MAX_BYTES;

function collectContent(headers: Record<string, string>, body: string, out: Content): void {
  const ct = headers['content-type'] || 'text/plain';
  const mimeType = ct.split(';')[0].trim().toLowerCase();
  const boundary = getParam(ct, 'boundary');

  if (mimeType.startsWith('multipart/') && boundary) {
    splitMultipart(body, boundary).forEach(section => {
      const part = splitHeaders(section);
      collectContent(part.headers, part.body, out);
    });
    return;
  }

  const data = decodeTransfer(body, (headers['content-transfer-encoding'] || '').trim().toLowerCase());
  const disposition = headers['content-disposition'] || '';
  const filename = getFilename(disposition, ct);
  const isAttachment = /^\s*attachment/i.test(disposition) || mimeType === 'message/rfc822';

  if (filename || isAttachment) {
    const isIcon =
      !isAttachment && !!headers['content-id'] && isInlineIcon(mimeType, data.length);
    if (!isIcon) {
      out.attachments.push({
        filename: filename || (mimeType === 'message/rfc822' ? 'message.eml' : 'unnamed'),
        mimeType,
        content: btoa(data),
      });
    }
  } else if (mimeType === 'text/html') {
    out.html = decodeText(data, getParam(ct, 'charset'));
  } else if (mimeType === 'text/plain' && !out.text.trim()) {
    out.text = decodeText(data, getParam(ct, 'charset'));
  }
}

export function parseDate(s: string): Date | null {
  // Стандартный RFC 2822: "Mon, 09 Dec 2024 14:32:00 +0300"
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d;

  // "09.12.2024 14:32"
  const m1 = s.match(/(\d{1,2})[./](\d{1,2})[./](\d{4})\s*(\d{1,2}):(\d{2})/);
  if (m1) return new Date(+m1[3], +m1[2] - 1, +m1[1], +m1[4], +m1[5]);

  // "9 дек. 2024, 14:32" (\w не матчит кириллицу)
  const months: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
    янв: 0, фев: 1, мар: 2, апр: 3, мая: 4, май: 4, июн: 5, июл: 6, авг: 7, сен: 8, окт: 9, ноя: 10, дек: 11,
  };
  const m2 = s.match(/(\d{1,2})\s+([а-яёa-z]{3})[а-яёa-z]*\.?\s+(\d{4})[,\sгв.]*(\d{1,2}):(\d{2})/i);
  if (m2) {
    const mon = months[m2[2].toLowerCase()];
    if (mon !== undefined) return new Date(+m2[3], mon, +m2[1], +m2[4], +m2[5]);
  }
  return null;
}

interface MessageSource {
  messageId: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  date: Date | null;
  text: string;
  attachments: Attachment[];
  headers: MessageHeaders;
  deliveredTo: string;
}

/** Общая сборка письма для .eml и .msg */
export function createMessage(src: MessageSource): Message {
  const email = src.fromEmail || 'unknown@email.com';
  const cleaned = cleanBody(src.text);
  const fallbackId = `${src.fromEmail}|${src.date ? src.date.getTime() : ''}|${src.subject}|${src.text.length}`;
  return {
    id: Math.random().toString(36).slice(2, 11),
    messageId: (src.messageId || fallbackId).replace(/[<>]/g, '').trim(),
    sender: { name: src.fromName || email, email, color: generateColor(email) },
    timestamp: src.date || new Date(),
    dateMissing: !src.date,
    size: 0,
    subject: src.subject,
    body: cleaned.body,
    hiddenText: cleaned.hidden,
    attachments: src.attachments,
    isReply: /^(re|т|отв|ответ)\s*:/i.test(src.subject),
    isForward: /^(fw|fwd|прв)\s*:/i.test(src.subject),
    headers: src.headers,
    deliveredTo: src.deliveredTo || undefined,
  };
}

function parseEml(buf: ArrayBuffer): Message {
  const raw = bytesToBinary(new Uint8Array(buf)).replace(/^\xEF\xBB\xBF/, '');
  const { headers, body } = splitHeaders(raw);
  if (!headers['from'] && !headers['date'] && !headers['subject']) {
    throw new Error('not an email');
  }
  const content: Content = { text: '', html: '', attachments: [] };
  collectContent(headers, body, content);
  const from = parseAddress(headers['from'] || '');

  return createMessage({
    messageId: headers['message-id'] || '',
    fromName: from.name,
    fromEmail: from.address,
    subject: decodeHeader(headers['subject'] || ''),
    date: parseDate(headers['date'] || ''),
    text: content.text.trim() ? content.text : stripHtml(content.html),
    attachments: content.attachments,
    headers: {
      references: headers['references'],
      inReplyTo: headers['in-reply-to'],
      to: headers['to'] || headers['delivered-to'] || '',
      cc: headers['cc'],
      replyTo: headers['reply-to'],
    },
    deliveredTo: parseAddress(headers['delivered-to'] || '').address,
  });
}

/** Формат определяется по содержимому, а не по расширению файла */
export async function parseEmailFile(file: File): Promise<Message> {
  const buf = await file.arrayBuffer();
  const message = isCfb(buf) ? parseMsg(buf) : parseEml(buf);
  return { ...message, size: file.size };
}
