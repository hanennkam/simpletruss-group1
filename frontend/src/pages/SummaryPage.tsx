import { useCallback, useEffect, useState } from 'react';
import type { Ticket, User } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { usersApi } from '../api/users.ts';
import { ErrorBox, Loading } from '../components/Feedback.tsx';
import { Icon } from '../components/Icon.tsx';
import { StatusDot } from '../components/StatusDot.tsx';
import { STATUSES, TYPES, TYPE_LABEL } from '../utils/labels.ts';
import { needsTriage } from '../utils/ticket.ts';

const percent = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

function Bars({ title, note, rows }: { title: string; note: string; rows: { label: string; count: number; color: string }[] }) {
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  return (
    <section className="card card-pad">
      <div className="card-title">
        <h2>{title}</h2>
        <span className="mono muted">{note}</span>
      </div>
      <div className="bars">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="bar-head">
              <span>{r.label}</span>
              <span className="mono muted">{r.count} ({percent(r.count, total)}%)</span>
            </div>
            <div className="bar">
              <i style={{ width: `${percent(r.count, total)}%`, background: r.color }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Plain sentences calculated from the tickets (not written by a language model). */
function summarise(tickets: Ticket[], team: User[]): string {
  if (tickets.length === 0) return 'No tickets yet.';
  const open = tickets.filter((t) => t.status !== 'COMPLETED');
  const top = TYPES.map((type) => ({ type, count: open.filter((t) => t.category === type).length })).sort((a, b) => b.count - a.count)[0]!;
  const waiting = open.filter(needsTriage);
  const busiest = team
    .map((u) => ({ name: u.name, count: open.filter((t) => t.assignee?.id === u.id).length }))
    .sort((a, b) => b.count - a.count)[0];
  const parts = [`${open.length} of ${tickets.length} tickets are still open or in progress.`];
  if (top.count > 0) parts.push(`${TYPE_LABEL[top.type]} is the largest group among them (${top.count}).`);
  parts.push(
    waiting.length > 0
      ? `${waiting.length} still need triage: ${waiting.map((t) => t.id).join(', ')}.`
      : 'Everything open has a confirmed category and an assignee.',
  );
  if (busiest && busiest.count > 0) parts.push(`${busiest.name} has the most active tickets (${busiest.count}).`);
  return parts.join(' ');
}

// Manager dashboard. Everything is counted from the ticket list: no extra API.
export function SummaryPage() {
  const [data, setData] = useState<{ tickets: Ticket[]; team: User[]; at: Date } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [tickets, team] = await Promise.all([ticketsApi.list(), usersApi.list()]);
      setData({ tickets, team, at: new Date() });
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!data) return <Loading text="Loading summary…" />;

  const { tickets, team } = data;
  const active = tickets.filter((t) => t.status !== 'COMPLETED');

  return (
    <>
      <div className="page-head">
        <div>
          <h1>AI summary dashboard</h1>
          <p className="muted">Ticket volume, AI classification breakdown and triage insights.</p>
        </div>
      </div>

      <div className="stats">
        <div className="card stat">
          <span className="stat-label">Total tickets</span>
          <strong>{tickets.length}</strong>
        </div>
        {STATUSES.map((s) => {
          const count = tickets.filter((t) => t.status === s).length;
          return (
            <div key={s} className="card stat">
              <span className="stat-label"><StatusDot status={s} /></span>
              <strong>{count}</strong>
              <span className="mono muted stat-share">{percent(count, tickets.length)}%</span>
            </div>
          );
        })}
      </div>

      <div className="two-up">
        <Bars
          title="Breakdown by AI type"
          note={`${tickets.length} tickets`}
          rows={TYPES.map((type) => ({
            label: TYPE_LABEL[type],
            count: tickets.filter((t) => t.category === type).length,
            color: `var(--${type === 'UNCATEGORIZED' ? 'uncat' : type.toLowerCase()})`,
          })).filter((r) => r.count > 0 || r.label !== TYPE_LABEL.UNCATEGORIZED)}
        />
        <Bars
          title="Active tickets by assignee"
          note={`${active.length} active`}
          rows={[
            ...team.map((u) => ({ label: u.name, count: active.filter((t) => t.assignee?.id === u.id).length, color: 'var(--indigo)' })),
            { label: 'Unassigned', count: active.filter((t) => !t.assignee).length, color: 'var(--open)' },
          ]}
        />
      </div>

      <section className="card card-pad ai-card">
        <div className="card-title">
          <h2 className="ai-title">
            <Icon name="sparkle" /> Queue summary
            <span className="mono muted">updated {data.at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
          </h2>
          <button type="button" className="btn" onClick={() => void load()}>
            <Icon name="rotate" size={14} /> Refresh summary
          </button>
        </div>
        <p className="summary-text">{summarise(tickets, team)}</p>
      </section>
    </>
  );
}
