import type { Ticket } from '@app/shared';
import { STATUSES, TYPE_LABEL } from './labels.ts';

export type SortKey = 'id' | 'title' | 'reporter' | 'category' | 'assignee' | 'status' | 'time';
export interface Sort {
  key: SortKey;
  dir: 'asc' | 'desc';
}

/** Newest first, the same order the API sends. */
export const DEFAULT_SORT: Sort = { key: 'id', dir: 'desc' };

export const SORT_LABEL: Record<SortKey, string> = {
  id: 'ID',
  title: 'Title',
  reporter: 'Reporter',
  category: 'Category',
  assignee: 'Assignee',
  status: 'Status',
  time: 'Date created',
};

const text = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });

function compare(a: Ticket, b: Ticket, key: SortKey): number {
  switch (key) {
    case 'id':
      return Number(a.id.slice(2)) - Number(b.id.slice(2));
    case 'title':
      return text(a.title, b.title);
    case 'reporter':
      return text(a.reporter.name, b.reporter.name);
    case 'category':
      return text(TYPE_LABEL[a.category], TYPE_LABEL[b.category]);
    case 'assignee':
      return text(a.assignee?.name ?? '', b.assignee?.name ?? '');
    case 'status':
      return STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status);
    case 'time':
      return a.createdAt.localeCompare(b.createdAt);
  }
}

/** A new sorted copy. Ties fall back to newest first so the order never jumps around. */
export function sortTickets(tickets: Ticket[], sort: Sort): Ticket[] {
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...tickets].sort((a, b) => {
    // Unassigned tickets stay at the bottom whichever way the assignee column is sorted.
    if (sort.key === 'assignee' && !a.assignee !== !b.assignee) return a.assignee ? -1 : 1;
    return sign * compare(a, b, sort.key) || compare(b, a, 'id');
  });
}
