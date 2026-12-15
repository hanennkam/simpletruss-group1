import { useCallback, useEffect, useState } from 'react';
import type { Role, Ticket, User } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { AiTriage, StatTiles } from '../components/BoardSummary.tsx';
import { TicketCard } from '../components/TicketCard.tsx';
import { ErrorBox, Loading } from '../components/Feedback.tsx';
import { StatusDot } from '../components/StatusDot.tsx';
import { STATUSES } from '../utils/labels.ts';
import { needsTriage } from '../utils/ticket.ts';
import { useAuth } from '../auth/AuthContext.tsx';

interface View {
  label: string;
  includes: (ticket: Ticket, user: User) => boolean;
}

const ALL: View = { label: 'All tickets', includes: () => true };

// The first view is the default: each role opens on the work that is waiting for them.
const BOARD: Record<Role, { title: string; subtitle: string; views: View[] }> = {
  STAFF: {
    title: 'My tickets',
    subtitle: 'Issues you reported. Open one to read replies from IT support.',
    views: [ALL],
  },
  MANAGER: {
    title: 'Triage board',
    subtitle: 'Confirm the category and assign each ticket to IT support.',
    views: [{ label: 'Needs triage', includes: needsTriage }, ALL],
  },
  AGENT: {
    title: 'IT support board',
    subtitle: 'Work on your tickets: reply to the reporter and move the status.',
    views: [{ label: 'Assigned to me', includes: (t, user) => t.assignee?.id === user.id }, ALL],
  },
};

// Board: tickets grouped by status, with status counts and the AI triage summary.
export function TicketListPage() {
  const user = useAuth().user!; // the route is behind RequireAuth
  const { title, subtitle, views } = BOARD[user.role];
  const [viewIndex, setViewIndex] = useState(0);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTickets(await ticketsApi.list());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Loading text="Loading tickets…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;

  const shown = tickets.filter((t) => views[viewIndex].includes(t, user));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {views.length > 1 && (
            <div className="seg" role="group" aria-label="Filter tickets">
              {views.map((v, i) => (
                <button
                  key={v.label}
                  type="button"
                  className={i === viewIndex ? 'active' : ''}
                  aria-pressed={i === viewIndex}
                  onClick={() => setViewIndex(i)}
                >
                  {v.label}
                  <span className="count">{tickets.filter((t) => v.includes(t, user)).length}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <StatTiles tickets={tickets} />
      </div>

      <div className="board-layout">
        <section className="board" aria-label="Tickets by status">
          {STATUSES.map((status) => {
            const column = shown.filter((t) => t.status === status);
            return (
              <div key={status} className="column">
                <div className="column-head">
                  <StatusDot status={status} />
                  <span className="count">{column.length}</span>
                </div>
                {column.length === 0 ? (
                  <p className="empty">No tickets</p>
                ) : (
                  column.map((t) => <TicketCard key={t.id} ticket={t} />)
                )}
              </div>
            );
          })}
        </section>
        <AiTriage tickets={tickets} />
      </div>
    </>
  );
}
