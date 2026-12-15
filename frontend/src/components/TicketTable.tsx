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

export function TicketTable({ tickets, columns, team, onAssign }: Props) {
  const navigate = useNavigate();

  function cell(t: Ticket, column: Column) {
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
              <td className="cell-title">
                <Link to={`/tickets/${t.id}`} onClick={(e) => e.stopPropagation()}>{t.title}</Link>
                {t.replies.length > 0 && (
                  <span className="replies-count" title={`${t.replies.length} replies`}>
                    <Icon name="message" /> {t.replies.length}
                  </span>
                )}
              </td>
              {columns.map((c) => (
                <td key={c}>{cell(t, c)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
