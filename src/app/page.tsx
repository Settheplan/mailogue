'use client';

import { useRef, useState } from 'react';
import FileUploader from '@/components/FileUploader';
import ChatWindow from '@/components/ChatWindow';
import Icon from '@/components/Icon';
import Landing from '@/components/Landing';
import Logo from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import ThreadOrganizer, { Distribution } from '@/components/ThreadOrganizer';
import { APP_NAME, APP_TAGLINE } from '@/lib/config';
import { parseEmailFile } from '@/lib/parser';
import { detectOwner, ownerCandidates } from '@/lib/owner';
import { sampleFiles } from '@/lib/sample';
import { addMessages, buildConversation, conversationTitle, participantsLabel } from '@/lib/conversations';
import { groupByThread, matchConversation } from '@/lib/threads';
import { I18nContext, useDetectedDict, useT } from '@/lib/i18n';
import { Conversation, Message } from '@/types';

const MAX_MESSAGES = 100;
const MB = 1024 * 1024;
// Больше браузер не выдерживает: перестают скачиваться вложения, затем падает вкладка
const MAX_FILE_MB = 50;
const MAX_TOTAL_MB = 100;

/** Список имён для сообщения, длинный — с многоточием */
const nameList = (names: string[]) => names.slice(0, 3).join(', ') + (names.length > 3 ? `… (${names.length})` : '');

export default function Home() {
  const dict = useDetectedDict();
  if (!dict) return null; // язык известен только в браузере
  return (
    <I18nContext.Provider value={dict}>
      <Viewer />
    </I18nContext.Provider>
  );
}

function Viewer() {
  const t = useT();
  const [conversations, setConversationsState] = useState<Conversation[]>([]);
  const [pendingMessages, setPendingState] = useState<Message[]>([]);
  const [chosenOwner, setChosenOwner] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const lockRef = useRef(false);
  // Refs обновляются сразу: handleFiles асинхронный и должен видеть свежие данные
  const conversationsRef = useRef<Conversation[]>([]);
  const pendingRef = useRef<Message[]>([]);
  const allMessages = ([] as Message[]).concat(...conversations.map(c => c.messages));
  const totalMessages = allMessages.length;
  const candidates = ownerCandidates(allMessages);
  const owner = candidates.indexOf(chosenOwner) !== -1 ? chosenOwner : detectOwner(allMessages);
  const isLanding = !conversations.length && !pendingMessages.length;

  const setConversations = (next: Conversation[]) => {
    conversationsRef.current = next;
    setConversationsState(next);
  };
  const setPending = (next: Message[]) => {
    pendingRef.current = next;
    setPendingState(next);
  };

  const handleFiles = async (selected: File[], rejected: string[] = []) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setTimeout(() => { lockRef.current = false; }, 500);

    setLoading(true);
    setError('');
    const loaded = ([] as Message[]).concat(...conversationsRef.current.map(c => c.messages), pendingRef.current);
    const tooBig: string[] = [];
    const overTotal: string[] = [];
    let totalSize = loaded.reduce((sum, m) => sum + m.size, 0);
    // Размер проверяем до чтения, чтобы большой файл не занял память
    const files = selected.filter(f => {
      if (f.size > MAX_FILE_MB * MB) { tooBig.push(f.name); return false; }
      if (totalSize + f.size > MAX_TOTAL_MB * MB) { overTotal.push(f.name); return false; }
      totalSize += f.size;
      return true;
    });

    const failed: string[] = [];
    const results = await Promise.all(
      files.map(f => parseEmailFile(f).catch(() => { failed.push(f.name); return null; }))
    );
    setLoading(false);
    const parsed = results.filter((m): m is Message => m !== null);

    // Дедупликация: против загруженных, ожидающих и внутри самой пачки
    const existing = ([] as Message[]).concat(...conversationsRef.current.map(c => c.messages), pendingRef.current);
    const seen = new Set(existing.map(m => m.messageId));
    const fresh = parsed.filter(m => {
      if (seen.has(m.messageId)) return false;
      seen.add(m.messageId);
      return true;
    });

    const notices: string[] = [];
    if (rejected.length) notices.push(t.wrongType(nameList(rejected)));
    if (tooBig.length) notices.push(t.tooBig(nameList(tooBig), MAX_FILE_MB));
    if (overTotal.length) notices.push(t.totalTooBig(nameList(overTotal), MAX_TOTAL_MB));
    if (failed.length) notices.push(t.parseFailed(nameList(failed)));
    if (parsed.length && !fresh.length) notices.push(t.noNew);

    const available = MAX_MESSAGES - existing.length;
    const toAdd = fresh.slice(0, Math.max(0, available));
    if (fresh.length > available) {
      notices.push(available <= 0 ? t.limitReached(MAX_MESSAGES) : t.limitPartial(available, fresh.length, MAX_MESSAGES));
    }
    const undated = toAdd.filter(m => m.dateMissing).length;
    if (undated) notices.push(t.datesMissing(undated));
    setError(notices.join(' '));
    if (!toAdd.length) return;

    // Продолжение уже открытой цепочки добавляем сразу, про остальное спрашиваем
    let updated = conversationsRef.current;
    const unmatched: Message[][] = [];
    groupByThread(toAdd).forEach(group => {
      const target = matchConversation(updated, group);
      if (target) updated = updated.map(c => (c.id === target.id ? addMessages(c, group) : c));
      else unmatched.push(group);
    });

    const nothingToChoose = !updated.length && !pendingRef.current.length && unmatched.length === 1;
    if (nothingToChoose) {
      setConversations([buildConversation(unmatched[0])]);
      return;
    }
    setConversations(updated);
    if (unmatched.length) setPending(pendingRef.current.concat(...unmatched));
  };

  const applyDistribution = (result: Distribution[]) => {
    let next = conversationsRef.current;
    result.forEach(({ convId, messages }) => {
      next = convId
        ? next.map(c => (c.id === convId ? addMessages(c, messages) : c))
        : [...next, buildConversation(messages)];
    });
    setConversations(next);
    setPending([]);
  };

  const removeMessage = (convId: string, msgId: string) => {
    setConversations(
      conversationsRef.current
        .map(c => (c.id === convId ? buildConversation(c.messages.filter(m => m.id !== msgId), c.id) : c))
        .filter(c => c.messages.length > 0)
    );
    setError('');
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="no-print sticky top-0 z-50 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 py-4 flex flex-wrap gap-2 items-center justify-between shadow-sm">
        <p className="flex items-center gap-2 text-xl font-bold text-gray-800 dark:text-gray-100">
          <Logo /> {APP_NAME}
          <span className="hidden md:inline ml-1 text-sm font-normal text-gray-600 dark:text-gray-300">{APP_TAGLINE}</span>
        </p>

          <div className="flex gap-2 items-center">
            {totalMessages > 0 && (
              <span className="text-xs text-gray-600 dark:text-gray-300 mr-2">
                {totalMessages}/{MAX_MESSAGES}
              </span>
            )}
          {/* Кнопки — только когда есть письма */}

          {conversations.length > 0 && (
            <>
              <button
                onClick={() => { setConversations([]); setPending([]); setError(''); }}
                aria-label={t.clear}
                title={t.clear}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition"
              >
                <Icon name="close" /> <span className="hidden sm:inline">{t.clear}</span>
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition"
              >
                <Icon name="pdf" /> PDF
              </button>
            </>
          )}

          <ThemeToggle />
        </div>
      </header>

      <div aria-live="polite">
        {error && <p className="no-print text-red-600 dark:text-red-400 px-4 text-sm mt-3 text-center">{error}</p>}
        {loading && <p className="text-gray-400 text-sm mt-3 text-center">{t.parsing}</p>}
      </div>

      {isLanding && <Landing onFiles={handleFiles} onSample={() => handleFiles(sampleFiles(t.lang))} />}

      <div className={`max-w-4xl mx-auto px-4 ${isLanding ? '' : 'py-6'}`}>
        {!isLanding && (
          <div className="sm:sticky top-[60px] z-40 no-print px-4 py-3 bg-gray-50 dark:bg-gray-900">
            <FileUploader onFiles={handleFiles} compact />
          </div>
        )}

        {pendingMessages.length > 0 && (
          <ThreadOrganizer
            key={pendingMessages.map(m => m.id).join()}
            messages={pendingMessages}
            conversations={conversations}
            onConfirm={applyDistribution}
            onCancel={() => setPending([])}
          />
        )}

        {candidates.length > 1 && (
          <label className="no-print mt-3 px-4 flex flex-wrap items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            {t.myMail}
            <select
              value={owner}
              onChange={e => setChosenOwner(e.target.value)}
              className="max-w-full px-2 py-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
            >
              {candidates.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        )}

        {/* Чаты */}
        {conversations.map(conv => (
          <div key={conv.id} className="mt-6">
            {/* Заголовок чата: линия, участники, тема */}
            <div className="chat-heading pt-2">
              <div className="relative my-4 break-inside-avoid">
                <div className="border-t-[3px] border-gray-400 dark:border-gray-500" />
                <div className="absolute top-1/2 left-2 max-w-[calc(100%-1rem)] -translate-y-1/2">
                  {/* Длинный список участников сокращается, число писем видно всегда */}
                  <div
                    title={participantsLabel(conv)}
                    className="flex items-baseline bg-gray-50 dark:bg-gray-900 px-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase whitespace-nowrap"
                  >
                    <span className="truncate">
                      {conv.participants.map((p, i) => (
                        <span key={i}>
                          {i > 0 && <span className="text-lg leading-none mx-1">↔</span>}
                          {p.split('@')[0]}
                        </span>
                      ))}
                    </span>
                    <span className="shrink-0 text-gray-500 dark:text-gray-400 ml-2">({t.mails(conv.messages.length)})</span>
                  </div>
                </div>
              </div>
              <h2 className="px-4 text-sm font-semibold text-gray-600 dark:text-gray-300 break-words">
                {conversationTitle(conv.messages) || t.noSubject}
              </h2>
            </div>

            <ChatWindow
              messages={conv.messages}
              title={conversationTitle(conv.messages)}
              owner={owner}
              onRemove={(msgId) => removeMessage(conv.id, msgId)}
            />
          </div>
        ))}
      </div>
    </main>
  );
}
