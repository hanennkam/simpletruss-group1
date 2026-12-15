import type { AiResult } from '@app/shared';
import { TYPE_LABEL } from '../utils/labels.ts';

// Shows the AI classification. A fallback result is labelled so users know the AI was unavailable.
export function TypeBadge({ ai }: { ai: AiResult | null }) {
  const type = ai?.type ?? 'UNCATEGORIZED';
  const fallback = ai?.source === 'fallback';
  return (
    <span className={`type type-${type.toLowerCase()}`} title={fallback ? 'AI unavailable, saved as Uncategorized' : 'Classified by AI'}>
      {TYPE_LABEL[type]}
      {fallback && ' · AI unavailable'}
    </span>
  );
}
