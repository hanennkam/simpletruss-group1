import { Link, useNavigate } from 'react-router-dom';
import type { Ticket, User } from '@app/shared';
import { Person } from './Avatar.tsx';
import { Icon } from './Icon.tsx';
import { StatusPill, StatusText } from './StatusDot.tsx';
import { TypeBadge } from './TypeBadge.tsx';
import { timeAgo } from '../utils/labels.ts';
import { categoryMark } from '../utils/ticket.ts';

export type Column = 'reporter' | 'category' | 'assignee' | 'status' | 'statusPill' | 'time';

const HEAD: Record<Column, string> = {
  reporter: 'Reporter',
  category: 'AI classification',
  assignee: 'Assignee',
  status: 'Status',
  statusPill: 'Status',
  time: 'Time',
};

interface Props {
  tickets: Ticket[];
  columns: Column[];
  team: User[];
  /** Given to managers only: assign straight from the list. */
  onAssign?: (ticket: Ticket, assigneeId: string) => void;
}

function Cell({ t, column, team, onAssign }: { t: Ticket; column: Column; team: User[]; onAssign?: Props['onAssign'] }) {
  switch (column) {
    case 'reporter':
      return <span className="muted">{t.reporter.name}</span>;
    case 'category':
      return <TypeBadge type={t.category} mark={categoryMark(t)} />;
    case 'assignee':
      if (t.assignee) return <Person user={t.assignee} />;
      return (
        <span className="assign-cell">
          <span className="tag-unassigned">Unassigned</span>
          {onAssign && t.status !== 'COMPLETED' && (
            <select
              className="assign-inline"
              aria-label={`Assign ${t.id}`}
              value=""
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => e.target.value && onAssign(t, e.target.value)}
            >
              <option value="">Assign</option>
              {team.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          )}
        </span>
      );
    case 'status':
      return (
        <span className="status-time">
          <StatusText status={t.status} /> <span className="muted">{timeAgo(t.createdAt)}</span>
        </span>
      );
    case 'statusPill':
      return <StatusPill status={t.status} />;
    case 'time':
      return <span className="muted">{timeAgo(t.createdAt)}</span>;
  }
}

function Title({ t }: { t: Ticket }) {
  return (
    <>
      <Link to={`/tickets/${t.id}`} onClick={(e) => e.stopPropagation()}>{t.title}</Link>
      {t.replies.length > 0 && (
        <span className="replies-count" title={`${t.replies.length} messages`}>
          <Icon name="message" /> {t.replies.length}
        </span>
      )}
    </>
  );
}

export function TicketTable({ tickets, columns, team, onAssign }: Props) {
  const navigate = useNavigate();
  return (
    <div className="card table-card">
      <table className="tickets">
        <thead>
          <tr>
            <th>ID</th>
            <th>Title</th>
            {columns.map((c) => (
              <th key={c}>{HEAD[c]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)}>
              <td className="mono muted">{t.id}</td>
              <td className="cell-title"><Title t={t} /></td>
              {columns.map((c) => (
                <td key={c}><Cell t={t} column={c} team={team} onAssign={onAssign} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The same tickets as cards: easier to scan on a projector or a phone. */
export function TicketCards({ tickets, columns, team, onAssign }: Props) {
  const navigate = useNavigate();
  return (
    <div className="cards">
      {tickets.map((t) => (
        <article key={t.id} className="card ticket-card" onClick={() => navigate(`/tickets/${t.id}`)}>
          <div className="ticket-card-top">
            <span className="mono muted">{t.id}</span>
            <StatusPill status={t.status} />
          </div>
          <h3 className="cell-title"><Title t={t} /></h3>
          <dl>
            {columns
              .filter((c) => c !== 'status' && c !== 'statusPill')
              .map((c) => (
                <div key={c}>
                  <dt>{HEAD[c]}</dt>
                  <dd><Cell t={t} column={c} team={team} onAssign={onAssign} /></dd>
                </div>
              ))}
          </dl>
        </article>
      ))}
    </div>
  );
}
