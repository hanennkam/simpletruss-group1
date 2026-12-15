import type { TicketStatus } from '@app/shared';
import { STATUS_LABEL } from '../utils/labels.ts';

/** Coloured dot + label, used in column headers and stat tiles. */
export function StatusDot({ status, label = true }: { status: TicketStatus; label?: boolean }) {
  return (
    <span className="status">
      <i className={`dot dot-${status.toLowerCase()}`} />
      {label && STATUS_LABEL[status]}
    </span>
  );
}

/** Tinted pill, used on tickets. */
export function StatusPill({ status }: { status: TicketStatus }) {
  return (
    <span className={`status-pill status-${status.toLowerCase()}`}>
      <i />
      {STATUS_LABEL[status]}
    </span>
  );
}
