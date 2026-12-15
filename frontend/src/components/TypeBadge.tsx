import type { TicketType } from '@app/shared';
import { TYPE_LABEL } from '../utils/labels.ts';
import { Icon } from './Icon.tsx';

const TITLE = { ai: 'Suggested by AI, not confirmed yet', confirmed: 'Confirmed by the manager' };

/** Category pill. mark: sparkle = AI suggestion, check = confirmed by a manager. */
export function TypeBadge({ type, mark }: { type: TicketType; mark?: 'ai' | 'confirmed' }) {
  return (
    <span className={`type type-${type.toLowerCase()}`} title={mark ? TITLE[mark] : 'Not classified'}>
      {mark && <Icon name={mark === 'ai' ? 'sparkle' : 'check'} />}
      {TYPE_LABEL[type]}
    </span>
  );
}
