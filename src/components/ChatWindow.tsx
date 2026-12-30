'use client';

import { CSSProperties, useState } from 'react';
import { Message } from '@/types';
import { formatDate, formatFileSize, formatTime, getInitials } from '@/lib/utils';
import { normalizeSubject } from '@/lib/threads';
import { useT } from '@/lib/i18n';
import Icon, { IconName } from '@/components/Icon';

interface Props {
  messages: Message[];
  title: string;
  owner: string;
  onRemove: (id: string) => void;
}

export default function ChatWindow({ messages, title, owner, onRemove }: Props) {
  return (
    <div className="space-y-2 sm:px-4 py-4">
      {messages.map((msg, i) => (
        <Bubble
          key={msg.id}
          msg={msg}
          prev={messages[i - 1]}
          own={msg.sender.email === owner}
          // Тему показываем, только если она отличается от заголовка чата
          showSubject={normalizeSubject(msg.subject) !== normalizeSubject(title)}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
}

const ACTION =
  'w-8 h-8 rounded-full flex items-center justify-center text-gray-500 dark:text-gray-400 bg-gray-200/70 dark:bg-gray-700/70 transition';

interface BubbleProps {
  msg: Message;
  prev?: Message;
  own: boolean;
  showSubject: boolean;
  onRemove: (id: string) => void;
}

function Bubble({ msg, prev, own, showSubject, onRemove }: BubbleProps) {
  const t = useT();
  const [collapsed, setCollapsed] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const isLong = msg.body.length > 80;
  // Длинное письмо в PDF делится между страницами, короткое печатается целиком
  const printLines = msg.body.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 75)), 0);
  const printClass = printLines > 25 ? 'print-split' : 'break-inside-avoid';
  const isSameSender = prev?.sender.email === msg.sender.email;
  const isSameDay = prev && msg.timestamp.toDateString() === prev.timestamp.toDateString();
  const time = formatTime(msg.timestamp, t.locale);
  const date = formatDate(msg.timestamp, t.locale);
  const bubbleColors = {
    '--bubble': msg.sender.color,
    '--bubble-dark': msg.sender.color.replace('65%, 88%', '25%, 24%'),
  } as CSSProperties;

  return (
    <div
      className={`group flex items-start gap-3 ${printClass} ${own ? 'flex-row-reverse' : ''} ${isSameSender ? 'mt-1' : 'mt-4'}`}
    >
      {/* На телефоне кружка нет: стороны и так видно, а место нужно тексту */}
      <div
        className="w-9 h-9 rounded-full hidden sm:flex items-center justify-center text-xs font-bold text-white shrink-0"
        style={{ backgroundColor: msg.sender.color.replace('65%, 88%', '45%, 42%') }}
      >
        {getInitials(msg.sender.name)}
      </div>

      <div className={`flex-1 min-w-0 flex flex-col ${own ? 'items-end' : 'items-start'}`}>
        <div className={`bubble-head flex flex-wrap items-baseline gap-x-2 mb-1 ${own ? 'justify-end' : ''}`}>
          {!isSameSender && (
            <span className="font-semibold text-[15px] text-gray-900 dark:text-gray-100">{msg.sender.name}</span>
          )}
          <span className="text-xs text-gray-600 dark:text-gray-300">{msg.dateMissing ? t.noDate : isSameDay ? time : `${date}, ${time}`}</span>
          {msg.isReply && (
            <span className="self-center text-gray-500 dark:text-gray-400" title={t.reply}><Icon name="reply" /></span>
          )}
          {msg.isForward && (
            <span className="self-center text-orange-600 dark:text-orange-400" title={t.forward}><Icon name="forward" /></span>
          )}
        </div>

        {showSubject && (
          <div className="bubble-head mb-1 text-xs font-semibold text-gray-600 dark:text-gray-300 break-words max-w-full">
            {msg.subject || t.noSubject}
          </div>
        )}

        {/* Пузырь и кнопки рядом с ним. На телефоне пузырь уже строки, чтобы стороны разошлись */}
        <div className={`bubble-row flex items-start gap-2 w-full sm:w-auto max-w-full ${own ? 'flex-row-reverse' : ''}`}>
          <div
            className={`bubble min-w-0 max-w-[82%] sm:max-w-xl rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm text-gray-900 dark:text-gray-100 ${own ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}
            style={bubbleColors}
          >
            <p className={`whitespace-pre-wrap break-words ${collapsed ? 'line-clamp-2' : ''}`}>
              {msg.body || <i className="opacity-70">{t.emptyBody}</i>}
            </p>
            {msg.hiddenText && (
              <div className="no-print mt-2">
                <button
                  onClick={() => setShowHidden(!showHidden)}
                  aria-expanded={showHidden}
                  aria-label={showHidden ? t.hideHidden : t.showHidden}
                  title={showHidden ? t.hideHidden : t.showHidden}
                  className="px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 hover:bg-black/20 dark:hover:bg-white/20 transition"
                >
                  <Icon name="more" className="w-5 h-4" />
                </button>
                {showHidden && (
                  <p className="mt-2 pt-2 border-t border-black/10 dark:border-white/10 whitespace-pre-wrap break-all text-xs opacity-80">
                    {msg.hiddenText}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="no-print flex flex-col gap-1 shrink-0">
            <button
              onClick={() => onRemove(msg.id)}
              className={`${ACTION} hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900 dark:hover:text-red-200`}
              aria-label={t.remove}
              title={t.remove}
            >
              <Icon name="close" />
            </button>
            {isLong && (
              <button
                onClick={() => setCollapsed(!collapsed)}
                className={`${ACTION} hover:bg-blue-100 hover:text-blue-700 dark:hover:bg-blue-900 dark:hover:text-blue-200`}
                aria-label={collapsed ? t.expand : t.collapse}
                title={collapsed ? t.expand : t.collapse}
              >
                <Icon name={collapsed ? 'down' : 'up'} />
              </button>
            )}
          </div>
        </div>

        {msg.attachments.length > 0 && (
          <div className={`flex flex-wrap gap-2 mt-2 ${own ? 'justify-end' : ''}`}>
            {msg.attachments.map((att, i) => (
              <div
                key={i}
                className="flex items-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-xs"
              >
                <Icon name={attachmentIcon(att.mimeType)} className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                <div className="flex flex-col">
                  <span className="font-medium text-gray-800 dark:text-gray-100 max-w-[180px] truncate" title={att.filename}>
                    {att.filename}
                  </span>
                  {att.content && (
                    <span className="text-gray-600 dark:text-gray-400">{formatFileSize(att.content.length * 0.75)}</span>
                  )}
                </div>
                {att.content && (
                  <a
                    href={`data:${att.mimeType};base64,${att.content}`}
                    download={att.filename}
                    className="no-print ml-1 p-1.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900 transition"
                    aria-label={`${t.download}: ${att.filename}`}
                    title={t.download}
                  >
                    <Icon name="download" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function attachmentIcon(mimeType: string): IconName {
  if (mimeType.startsWith('image/')) return 'image';
  if (/zip|compressed|rar|7z/.test(mimeType)) return 'archive';
  if (/sheet|excel|csv/.test(mimeType)) return 'table';
  if (/pdf|word|document|text/.test(mimeType)) return 'pdf';
  if (/rfc822|outlook/.test(mimeType)) return 'mail';
  return 'file';
}
