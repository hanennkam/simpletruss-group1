import type { TicketStatus, TicketType } from '@app/shared';

export const STATUSES: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'COMPLETED'];

export const STATUS_LABEL: Record<TicketStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
};

export const TYPES: TicketType[] = ['BUG', 'FEATURE', 'QUESTION', 'UNCATEGORIZED'];

export const TYPE_LABEL: Record<TicketType, string> = {
  BUG: 'Bug',
  FEATURE: 'Feature',
  QUESTION: 'Question',
  UNCATEGORIZED: 'Uncategorized',
};

export function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
