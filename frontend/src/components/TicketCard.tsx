import { Link } from 'react-router-dom';
import type { Ticket } from '@app/shared';
import { TypeBadge } from './TypeBadge.tsx';
import { timeAgo } from '../utils/labels.ts';

export function TicketCard({ ticket }: { ticket: Ticket }) {
  return (
    <Link to={`/tickets/${ticket.id}`} className="card">
      <div className="card-top">
        <span className="mono">{ticket.id}</span>
        <span>{timeAgo(ticket.createdAt)}</span>
      </div>
      <h3>{ticket.title}</h3>
      <div className="card-foot">
        <TypeBadge ai={ticket.aiResult} />
        <span className={ticket.assignee ? '' : 'muted'}>{ticket.assignee?.name ?? 'Unassigned'}</span>
      </div>
    </Link>
  );
}
