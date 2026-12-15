import { useCallback, useEffect, useState } from 'react';
import type { Ticket } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { AiTriage, StatTiles } from '../components/BoardSummary.tsx';
import { TicketCard } from '../components/TicketCard.tsx';
import { ErrorBox, Loading } from '../components/Feedback.tsx';
import { StatusDot } from '../components/StatusDot.tsx';
import { STATUSES } from '../utils/labels.ts';
import { useAuth } from '../auth/AuthContext.tsx';

// Board: tickets grouped by status, with status counts and the AI triage summary.
export function TicketListPage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'STAFF';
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

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{isStaff ? 'My tickets' : 'IT support board'}</h1>
          <p className="muted">
            {isStaff
              ? `${tickets.length} requests you reported · IT support picks them up and updates the status here.`
              : `${tickets.length} requests · reported, classified by AI, assigned and tracked in one place.`}
          </p>
        </div>
        <StatTiles tickets={tickets} />
      </div>

      <div className="board-layout">
        <section className="board" aria-label="Tickets by status">
          {STATUSES.map((status) => {
            const column = tickets.filter((t) => t.status === status);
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
