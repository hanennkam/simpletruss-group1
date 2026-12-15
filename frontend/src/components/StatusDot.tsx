import type { TicketStatus } from '@app/shared';
import { STATUS_LABEL } from '../utils/labels.ts';

/** Coloured dot + label, used in stat tiles. */
export function StatusDot({ status }: { status: TicketStatus }) {
  return (
    <span className="status">
      <i className={`dot dot-${status.toLowerCase()}`} />
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Same, for table cells. */
export const StatusText = StatusDot;

/** Filled pill, used on tickets. */
export function StatusPill({ status }: { status: TicketStatus }) {
  return (
    <span className={`status-pill status-${status.toLowerCase()}`}>
      <i />
      {STATUS_LABEL[status]}
    </span>
  );
}
