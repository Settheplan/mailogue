import { Attachment, Message } from '@/types';
import { readCfb, Storage } from '@/lib/cfb';
import {
  bytesToBinary, createMessage, decodeText, isInlineIcon, parseAddress, parseDate, parseHeaders,
} from '@/lib/parser';
import { stripHtml } from '@/lib/utils';

/*
 * Письмо Outlook (.msg, MS-OXMSG). Каждое поле — отдельный поток
 * __substg1.0_XXXXTTTT, где XXXX — номер свойства, TTTT — его тип.
 */
const UNICODE = '001F';
const ANSI = '001E';
const BINARY = '0102';

function charsetOf(codepage: number): string {
  if (codepage === 65001) return 'utf-8';
  if (codepage === 20866) return 'koi8-r';
  if (codepage === 932) return 'shift_jis';
  if (codepage >= 1250 && codepage <= 1258) return `windows-${codepage}`;
  if (codepage >= 28591 && codepage <= 28605) return `iso-8859-${codepage - 28590}`;
  return '';
}

/** Свойства фиксированной длины: числа и даты */
function fixedProps(storage: Storage, headerSize: number): (id: string, type: string) => DataView | null {
  const data = storage.streams['__properties_version1.0'] || new Uint8Array(0);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return (id, type) => {
    const tag = parseInt(id + type, 16);
    for (let at = headerSize; at + 16 <= data.length; at += 16) {
      if (view.getUint32(at, true) === tag) return new DataView(data.buffer, data.byteOffset + at + 8, 8);
    }
    return null;
  };
}

function binary(storage: Storage, id: string): Uint8Array | undefined {
  return storage.streams[`__substg1.0_${id}${BINARY}`];
}

function textReader(storage: Storage, charset: string): (id: string) => string {
  return id => {
    const wide = storage.streams[`__substg1.0_${id}${UNICODE}`];
    const ansi = storage.streams[`__substg1.0_${id}${ANSI}`];
    const value = wide
      ? new TextDecoder('utf-16le').decode(wide)
      : ansi ? decodeText(bytesToBinary(ansi), charset) : '';
    return value.replace(/\0+$/, '').trim();
  };
}

const smtp = (...values: string[]) => (values.filter(v => /^[^\s@]+@[^\s@]+$/.test(v))[0] || '').toLowerCase();

const children = (storage: Storage, prefix: string) =>
  Object.keys(storage.storages).filter(k => k.indexOf(prefix) === 0).sort().map(k => storage.storages[k]);

export function parseMsg(buf: ArrayBuffer): Message {
  const root = readCfb(buf);
  if (!root.streams['__properties_version1.0']) throw new Error('not an Outlook message');

  const fixed = fixedProps(root, 32);
  const number = (id: string) => fixed(id, '0003')?.getUint32(0, true) || 0;
  const date = (id: string): Date | null => {
    const v = fixed(id, '0040'); // FILETIME: 100 нс с 1601 года
    if (!v) return null;
    const ms = (v.getUint32(4, true) * 4294967296 + v.getUint32(0, true)) / 10000 - 11644473600000;
    return ms > 0 ? new Date(ms) : null;
  };
  const charset = charsetOf(number('3FFD')) || charsetOf(number('3FDE'));
  const text = textReader(root, charset);

  // Исходные заголовки интернет-письма есть только у полученных писем
  const headers = parseHeaders(bytesToBinary(new TextEncoder().encode(text('007D'))));

  const recipients = children(root, '__recip_version1.0_').map(r => {
    const get = textReader(r, charset);
    return {
      name: get('3001'),
      email: smtp(get('39FE'), get('3003'), get('3001')),
      type: fixedProps(r, 8)('0C15', '0003')?.getUint32(0, true) || 1,
    };
  });
  const recipientList = (type: number) =>
    recipients
      .filter(r => r.type === type)
      .map(r => (r.email ? `${r.name.replace(/[<>,;"@]/g, ' ').trim()} <${r.email}>` : r.name))
      .join(', ');

  const headerFrom = parseAddress(headers['from'] || '');
  const senderName = text('0042') || text('0C1A') || headerFrom.name;
  const sameName = recipients.filter(r => r.name === senderName)[0];
  // У внутренних писем Exchange вместо адреса бывает «/O=...»: тогда опознаём человека по имени
  const senderEmail =
    smtp(text('5D02'), text('5D01'), text('0065'), text('0C1F'), headerFrom.address, sameName ? sameName.email : '') ||
    senderName.toLowerCase();

  const attachments: Attachment[] = [];
  children(root, '__attach_version1.0_').forEach(a => {
    const get = textReader(a, charset);
    const embedded = a.storages['__substg1.0_3701000D'];
    const data = binary(a, '3701');
    const mimeType = get('370E').toLowerCase() || 'application/octet-stream';
    if (data && get('3712') && isInlineIcon(mimeType, data.length)) return;
    if (!data && !embedded) return;
    attachments.push({
      filename: get('3707') || get('3704') || get('3001') || 'unnamed',
      mimeType,
      // Вложенное письмо Outlook — это папка внутри файла, отдельно его не скачать
      content: data ? btoa(bytesToBinary(data)) : '',
    });
  });

  const htmlBytes = binary(root, '1013');
  const html = htmlBytes
    ? decodeText(bytesToBinary(htmlBytes), charsetOf(number('3FDE')) || charset)
    : text('1013');

  return createMessage({
    messageId: text('1035') || headers['message-id'] || '',
    fromName: senderName,
    fromEmail: senderEmail,
    subject: text('0037'),
    date: date('0039') || (headers['date'] ? parseDate(headers['date']) : null) || date('0E06') || date('3007'),
    text: text('1000') || stripHtml(html),
    attachments,
    headers: {
      references: text('1039') || headers['references'],
      inReplyTo: text('1042') || headers['in-reply-to'],
      to: recipientList(1) || headers['to'] || text('0E04'),
      cc: recipientList(2) || headers['cc'],
      replyTo: headers['reply-to'],
    },
    deliveredTo: smtp(text('5D07'), text('0076'), headers['delivered-to'] || ''),
  });
}
