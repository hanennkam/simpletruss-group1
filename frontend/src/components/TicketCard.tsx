import { Link } from 'react-router-dom';
import type { Ticket } from '@app/shared';
import { TypeBadge } from './TypeBadge.tsx';
import { Person } from './Avatar.tsx';
import { timeAgo } from '../utils/labels.ts';

export function TicketCard({ ticket }: { ticket: Ticket }) {
  return (
    <Link to={`/tickets/${ticket.id}`} className="card ticket">
      <div className="ticket-top">
        <span><span className="mono">{ticket.id}</span> · by {ticket.reporter.name}</span>
        <span>{timeAgo(ticket.createdAt)}</span>
      </div>
      <h3>{ticket.title}</h3>
      <div className="ticket-foot">
        <TypeBadge ai={ticket.aiResult} />
        {ticket.assignee ? <Person user={ticket.assignee} /> : <span className="unassigned">Unassigned</span>}
      </div>
    </Link>
  );
}
