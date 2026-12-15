import type { Ticket } from '@app/shared';
import { TYPE_LABEL, formatDateTime } from '../utils/labels.ts';

// Built from the current ticket: we store when it was created and when its status last
// changed, not a full history.
export function Timeline({ ticket }: { ticket: Ticket }) {
  const { status, assignee, aiResult } = ticket;
  const started = status !== 'OPEN';
  const done = status === 'COMPLETED';
  const steps = [
    {
      title: 'Submitted',
      text: `Submitted by ${ticket.reporter.name} · ${aiResult.source === 'ai' ? `AI suggested ${TYPE_LABEL[aiResult.type]}` : 'AI was unavailable'}`,
      reached: true,
      time: ticket.createdAt,
    },
    {
      title: assignee ? `Assigned to ${assignee.name} (IT Support)` : 'Assignment',
      text: assignee ? 'Routed by the manager' : 'Waiting for the manager to assign IT Support',
      reached: !!assignee,
      time: null,
    },
    {
      title: 'In Progress',
      text: started ? `${assignee?.name ?? 'IT Support'} started work` : 'Starts when IT Support begins work',
      reached: started,
      time: status === 'IN_PROGRESS' ? ticket.statusChangedAt : null,
    },
    {
      title: 'Completed',
      text: done ? 'Issue resolved' : 'Pending resolution',
      reached: done,
      time: done ? ticket.statusChangedAt : null,
    },
  ];
  const current = steps.map((s) => s.reached).lastIndexOf(true);

  return (
    <ol className="timeline">
      {steps.map((s, i) => (
        <li key={i} className={`${s.reached ? 'reached' : ''} ${i === current ? `current current-${status.toLowerCase()}` : ''}`}>
          <span className="tl-dot" />
          <div className={s.reached ? '' : 'pending'}>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </div>
          <span className="tl-time">{s.time ? formatDateTime(s.time) : s.reached ? '' : 'Pending'}</span>
        </li>
      ))}
    </ol>
  );
}
