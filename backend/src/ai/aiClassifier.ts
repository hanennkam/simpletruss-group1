import type { AiResult } from '@app/shared';

// The AI feature is an independent module behind this interface, never logic in the UI.
// Implementations: rule-based (default), or an external LLM later. Swap without touching services.
export interface AiClassifier {
  classify(input: { title: string; description: string }): Promise<AiResult>;
}

// Used when the classifier throws or times out, so ticket creation never fails because of AI.
export const FALLBACK_AI_RESULT: AiResult = {
  type: 'UNCATEGORIZED',
  source: 'fallback',
};

// TODO (Backend B): implement RuleBasedClassifier (keywords -> BUG / FEATURE / QUESTION)
// and a safeClassify() wrapper with a timeout that returns FALLBACK_AI_RESULT on error.
