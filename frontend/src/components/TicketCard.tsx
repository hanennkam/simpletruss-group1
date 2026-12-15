import { Link } from 'react-router-dom';
import type { Ticket } from '@app/shared';
import { TypeBadge } from './TypeBadge.tsx';
import { Person } from './Avatar.tsx';
import { Icon } from './Icon.tsx';
import { timeAgo } from '../utils/labels.ts';
import { categoryMark } from '../utils/ticket.ts';

export function TicketCard({ ticket }: { ticket: Ticket }) {
  const replies = ticket.replies.length;
  return (
    <Link to={`/tickets/${ticket.id}`} className="card ticket">
      <div className="ticket-top">
        <span><span className="mono">{ticket.id}</span> · by {ticket.reporter.name}</span>
        <span>{timeAgo(ticket.createdAt)}</span>
      </div>
      <h3>{ticket.title}</h3>
      <div className="ticket-foot">
        <TypeBadge type={ticket.category} mark={categoryMark(ticket)} />
        <span className="ticket-people">
          {replies > 0 && (
            <span className="replies-count" title={`${replies} ${replies === 1 ? 'reply' : 'replies'}`}>
              <Icon name="message" size={13} /> {replies}
            </span>
          )}
          {ticket.assignee ? <Person user={ticket.assignee} /> : <span className="unassigned">Unassigned</span>}
        </span>
      </div>
    </Link>
  );
}
