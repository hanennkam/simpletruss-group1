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

/** Dot + plain label (no pill background), used on tickets. */
export const StatusPill = StatusDot;
