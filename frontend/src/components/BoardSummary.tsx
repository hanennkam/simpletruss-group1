import type { Ticket } from '@app/shared';
import { STATUSES, STATUS_LABEL, TYPES, TYPE_LABEL } from '../utils/labels.ts';

// Progress overview for admins/managers: counts are computed from the ticket list, no extra API.
export function BoardSummary({ tickets }: { tickets: Ticket[] }) {
  const byStatus = (s: string) => tickets.filter((t) => t.status === s).length;
  const byType = (k: string) => tickets.filter((t) => (t.aiResult?.type ?? 'UNCATEGORIZED') === k).length;
  const total = tickets.length || 1;

  return (
    <section className="summary">
      {STATUSES.map((s) => (
        <div key={s} className="stat">
          <span className="status">
            <i className={`dot dot-${s.toLowerCase()}`} />
            {STATUS_LABEL[s]}
          </span>
          <strong>{byStatus(s)}</strong>
        </div>
      ))}
      <div className="stat triage">
        <span className="status">AI triage · {tickets.length} tickets</span>
        {TYPES.map((k) => (
          <div key={k} className="bar-row">
            <span>{TYPE_LABEL[k]}</span>
            <span className="bar">
              <i className={`fill type-${k.toLowerCase()}`} style={{ width: `${(byType(k) / total) * 100}%` }} />
            </span>
            <span className="mono">{byType(k)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
