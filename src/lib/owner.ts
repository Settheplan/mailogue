import { Message } from '@/types';

/** Адреса, которые могут быть «моими»: владельцы ящиков и все отправители */
export function ownerCandidates(messages: Message[]): string[] {
  const all = new Set<string>();
  messages.forEach(m => {
    if (m.deliveredTo) all.add(m.deliveredTo);
    all.add(m.sender.email);
  });
  return Array.from(all);
}

/**
 * Чей это ящик: чаще всего встречается в Delivered-To, а если такого заголовка нет,
 * то адрес, который участвует в наибольшем числе писем (при равенстве — первый отправитель).
 */
export function detectOwner(messages: Message[]): string {
  const best = (lists: string[][]): string => {
    const counts: Record<string, number> = {};
    let winner = '';
    lists.forEach(list => list.forEach(e => { counts[e] = (counts[e] || 0) + 1; }));
    lists.forEach(list => list.forEach(e => { if (!winner || counts[e] > counts[winner]) winner = e; }));
    return winner;
  };
  const delivered = best(messages.map(m => (m.deliveredTo ? [m.deliveredTo] : [])));
  if (delivered) return delivered;

  const sorted = [...messages].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  const candidates = ownerCandidates(messages);
  return best(sorted.map(m => {
    const text = `${m.headers?.to || ''},${m.headers?.cc || ''}`.toLowerCase();
    return candidates
      .filter(c => c === m.sender.email || text.indexOf(c) !== -1)
      .sort((a, b) => Number(b === m.sender.email) - Number(a === m.sender.email));
  }));
}
