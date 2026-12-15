import type { Ticket, TicketStatus } from '@app/shared';
import { STATUSES, STATUS_LABEL, formatDateTime } from '../utils/labels.ts';

// Built from the current status: we store when the ticket was created and when its status
// last changed, not a full history.
export function Timeline({ ticket }: { ticket: Ticket }) {
  const reachedIndex = STATUSES.indexOf(ticket.status);
  const text: Record<TicketStatus, string> = {
    OPEN: ticket.assignee ? `Assigned to ${ticket.assignee.name}` : 'Waiting for the manager to assign',
    IN_PROGRESS: ticket.assignee ? `${ticket.assignee.name} works on it` : 'IT support works on it',
    COMPLETED: 'Issue resolved',
  };
  const steps = [
    { key: 'CREATED', title: 'Created', text: `Reported by ${ticket.reporter.name}`, reached: true, current: false, time: ticket.createdAt },
    ...STATUSES.map((status, i) => ({
      key: status,
      title: STATUS_LABEL[status],
      text: text[status],
      reached: i <= reachedIndex,
      current: i === reachedIndex,
      time: i === reachedIndex ? ticket.statusChangedAt : null,
    })),
  ];

  return (
    <ol className="timeline">
      {steps.map((s) => (
        <li key={s.key} className={`${s.reached ? 'reached' : ''} ${s.current ? 'current' : ''}`}>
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
