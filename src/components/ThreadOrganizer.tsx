'use client';

import { useMemo, useState } from 'react';
import { Conversation, Message } from '@/types';
import { groupByThread } from '@/lib/threads';
import { conversationTitle, participantsLabel } from '@/lib/conversations';
import { formatDate, formatTime } from '@/lib/utils';
import { useT } from '@/lib/i18n';

export interface Distribution {
  convId?: string; // если не задан — создать новый чат
  messages: Message[];
}

interface Props {
  messages: Message[];
  conversations: Conversation[];
  onConfirm: (result: Distribution[]) => void;
  onCancel: () => void;
}

type Assignment = Record<string, string>; // id письма → id чата или 'new-N'

const isNew = (key: string) => key.indexOf('new-') === 0;
const newNumber = (key: string) => parseInt(key.slice(4), 10);

function assign(groups: Message[][]): Assignment {
  const result: Assignment = {};
  groups.forEach((g, i) => g.forEach(m => { result[m.id] = `new-${i}`; }));
  return result;
}

export default function ThreadOrganizer({ messages, conversations, onConfirm, onCancel }: Props) {
  const t = useT();
  const threads = useMemo(() => groupByThread(messages), [messages]);
  const sorted = useMemo(() => ([] as Message[]).concat(...threads), [threads]);
  const [assignment, setAssignment] = useState<Assignment>(() => assign(threads));

  const used = Array.from(new Set(sorted.map(m => assignment[m.id])));
  const newKeys = used.filter(isNew).sort((a, b) => newNumber(a) - newNumber(b));
  const targets = [...conversations.map(c => c.id).filter(id => used.indexOf(id) !== -1), ...newKeys];
  const inTarget = (key: string) => sorted.filter(m => assignment[m.id] === key);

  const convLabel = (c: Conversation) =>
    `${participantsLabel(c)} · ${conversationTitle(c.messages) || t.noSubject}`;
  const targetLabel = (key: string) => {
    const conv = conversations.filter(c => c.id === key)[0];
    if (conv) return `${t.orgExisting}: ${convLabel(conv)}`;
    return `${t.orgChat(newKeys.indexOf(key) + 1)}: ${conversationTitle(inTarget(key)) || t.noSubject}`;
  };

  const move = (msgId: string, value: string) => {
    const target = value === 'create' ? `new-${Math.max(-1, ...newKeys.map(newNumber)) + 1}` : value;
    setAssignment(prev => ({ ...prev, [msgId]: target }));
  };

  const confirm = () =>
    onConfirm(targets.map(key => ({ convId: isNew(key) ? undefined : key, messages: inTarget(key) })));

  const presets: { label: string; value: Assignment }[] = [
    { label: t.orgThreads(threads.length), value: assign(threads) },
  ];
  if (messages.length > 1) {
    if (threads.length > 1) presets.push({ label: t.orgOne, value: assign([sorted]) });
    if (threads.length < messages.length) presets.push({ label: t.orgEach, value: assign(sorted.map(m => [m])) });
  }
  conversations.forEach(c => {
    const value: Assignment = {};
    sorted.forEach(m => { value[m.id] = c.id; });
    presets.push({ label: `${t.orgInto} ${convLabel(c)}`, value });
  });

  return (
    <section className="no-print mt-4 p-4 bg-amber-50 dark:bg-gray-800 border border-amber-200 dark:border-amber-700 rounded-xl">
      <h2 className="font-semibold text-amber-900 dark:text-amber-200">{t.orgTitle}</h2>
      <p className="text-sm text-amber-800 dark:text-gray-300 mt-1">{t.orgInfo(messages.length, threads.length)}</p>

      <div className="flex flex-wrap gap-2 mt-3">
        {presets.map((p, i) => {
          const active = sorted.every(m => assignment[m.id] === p.value[m.id]);
          return (
            <button
              key={i}
              onClick={() => setAssignment(p.value)}
              aria-pressed={active}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition max-w-full truncate ${
                active
                  ? 'bg-amber-700 border-amber-700 text-white'
                  : 'bg-white dark:bg-gray-700 border-amber-300 dark:border-gray-600 text-amber-900 dark:text-gray-100 hover:bg-amber-100 dark:hover:bg-gray-600'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 space-y-3">
        {targets.map(key => (
          <div key={key} className="rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-900 overflow-hidden">
            <div className="px-3 py-2 text-sm font-semibold text-gray-800 dark:text-gray-100 bg-gray-100 dark:bg-gray-700 truncate">
              {targetLabel(key)}
            </div>
            {inTarget(key).map(m => (
              <div key={m.id} className="px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-gray-100 dark:border-gray-700 text-sm">
                <div className="flex-1 min-w-[200px]">
                  <div className="font-medium text-gray-800 dark:text-gray-100 truncate">{m.subject || t.noSubject}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    {m.sender.name} · {m.dateMissing ? t.noDate : `${formatDate(m.timestamp, t.locale)}, ${formatTime(m.timestamp, t.locale)}`}
                  </div>
                </div>
                <select
                  value={key}
                  onChange={e => move(m.id, e.target.value)}
                  aria-label={t.orgMove}
                  title={t.orgMove}
                  className="w-44 px-2 py-1 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-xs text-gray-800 dark:text-gray-100"
                >
                  {conversations.map(c => <option key={c.id} value={c.id}>{convLabel(c)}</option>)}
                  {newKeys.map((k, i) => <option key={k} value={k}>{t.orgChat(i + 1)}</option>)}
                  <option value="create">{t.orgNew}</option>
                </select>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="flex gap-2 mt-4">
        <button onClick={confirm} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition">
          {t.orgConfirm}
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg text-sm hover:bg-gray-300 dark:hover:bg-gray-600 transition"
        >
          {t.cancel}
        </button>
      </div>
    </section>
  );
}
