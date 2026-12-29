import { Conversation, Message } from '@/types';
import { displaySubject } from '@/lib/threads';

export function extractEmails(raw: string): string[] {
  return (raw.match(/[^\s<>,;:"'()]+@[^\s<>,;:"'()]+/g) || []).map(s => s.toLowerCase());
}

function collectParticipants(messages: Message[]): string[] {
  const emails = new Set<string>();
  messages.forEach(m => {
    emails.add(m.sender.email);
    extractEmails(m.headers?.to || '').forEach(e => emails.add(e));
  });
  return Array.from(emails);
}

/** Собирает чат из писем: сортировка по дате, участники — по всем письмам */
export function buildConversation(messages: Message[], id?: string): Conversation {
  return {
    id: id || Math.random().toString(36).slice(2, 11),
    participants: collectParticipants(messages),
    messages: [...messages].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime()),
  };
}

export function addMessages(conv: Conversation, messages: Message[]): Conversation {
  return buildConversation([...conv.messages, ...messages], conv.id);
}

export function participantsLabel(conv: Conversation): string {
  return conv.participants.map(p => p.split('@')[0]).join(' ↔ ');
}

export function conversationTitle(messages: Message[]): string {
  return messages.length ? displaySubject(messages[0].subject) : '';
}
