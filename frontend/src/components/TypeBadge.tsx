import type { AiResult } from '@app/shared';
import { TYPE_LABEL } from '../utils/labels.ts';
import { Icon } from './Icon.tsx';

// Shows the AI classification. A fallback result is labelled so users know the AI was unavailable.
export function TypeBadge({ ai }: { ai: AiResult | null }) {
  const type = ai?.type ?? 'UNCATEGORIZED';
  const fromAi = ai?.source === 'ai';
  return (
    <span
      className={`type type-${type.toLowerCase()}`}
      title={fromAi ? 'Classified by AI' : 'AI unavailable, saved as Uncategorized'}
    >
      {fromAi && <Icon name="sparkle" />}
      {TYPE_LABEL[type]}
    </span>
  );
}
