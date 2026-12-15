import type { Ticket, TicketStatus } from '@app/shared';
import { STATUSES, TYPES, TYPE_LABEL } from '../utils/labels.ts';
import { StatusDot } from './StatusDot.tsx';
import { Icon } from './Icon.tsx';

const STAT_HINT: Record<TicketStatus, string> = {
  OPEN: 'Waiting for IT',
  IN_PROGRESS: 'Being worked on',
  COMPLETED: 'Resolved',
};

// Counts come from the ticket list itself: no extra API.
export function StatTiles({ tickets }: { tickets: Ticket[] }) {
  return (
    <div className="stats">
      {STATUSES.map((s) => (
        <div key={s} className="card stat">
          <span className="stat-label">
            <StatusDot status={s} />
          </span>
          <strong>{tickets.filter((t) => t.status === s).length}</strong>
          <span className="muted" style={{ fontSize: 12 }}>{STAT_HINT[s]}</span>
        </div>
      ))}
    </div>
  );
}

const SWATCH: Record<string, string> = {
  BUG: 'var(--bug)',
  FEATURE: 'var(--feature)',
  QUESTION: 'var(--question)',
  UNCATEGORIZED: 'var(--uncat)',
};

/** AI triage panel: how the classifier split the tickets, as a donut + legend. */
export function AiTriage({ tickets }: { tickets: Ticket[] }) {
  const total = tickets.length;
  const counts = TYPES.map((k) => ({
    type: k,
    count: tickets.filter((t) => (t.aiResult?.type ?? 'UNCATEGORIZED') === k).length,
  }));
  const fallbacks = tickets.filter((t) => t.aiResult?.source !== 'ai').length;

  let start = 0;
  const stops = counts
    .filter((c) => c.count > 0)
    .map((c) => {
      const end = start + (c.count / total) * 100;
      const stop = `${SWATCH[c.type]} ${start}% ${end}%`;
      start = end;
      return stop;
    });
  const background = total ? `conic-gradient(${stops.join(', ')})` : 'var(--surface)';

  return (
    <aside className="card card-pad ai-card triage" aria-label="AI triage summary">
      <div className="card-title">
        <h2 className="ai-title">
          <Icon name="sparkle" /> AI Triage
        </h2>
      </div>
      <div className="donut" style={{ background }}>
        <div className="donut-label">
          <strong>{total}</strong>
          <span>tickets</span>
        </div>
      </div>
      <div className="legend">
        {counts.map((c) => (
          <div key={c.type} className="legend-row">
            <i className={`dot swatch-${c.type.toLowerCase()}`} />
            <span>{TYPE_LABEL[c.type]}</span>
            <span className="mono muted">
              {c.count}
              {total > 0 && ` (${Math.round((c.count / total) * 100)}%)`}
            </span>
          </div>
        ))}
      </div>
      <p className="note">
        <strong>How it works</strong>
        Every new ticket is tagged as Bug, Feature or Question. If the AI is unavailable, it is saved as Uncategorized
        {fallbacks > 0 ? ` (${fallbacks} so far).` : '.'}
      </p>
    </aside>
  );
}
