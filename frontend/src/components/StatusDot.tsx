import type { TicketStatus } from '@app/shared';
import { STATUS_LABEL } from '../utils/labels.ts';

export function StatusDot({ status, label = true }: { status: TicketStatus; label?: boolean }) {
  return (
    <span className="status">
      <i className={`dot dot-${status.toLowerCase()}`} />
      {label && STATUS_LABEL[status]}
    </span>
  );
}
