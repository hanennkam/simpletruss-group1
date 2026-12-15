import type { AiResult } from '@app/shared';

export interface ClassifyInput {
  title: string;
  description: string;
}

// The AI feature is an independent module behind this interface, never logic in the UI.
// Implementations: RuleBasedClassifier (default), FailingClassifier (demo/tests),
// or an external LLM later. Swap without touching the ticket service.
export interface AiClassifier {
  classify(input: ClassifyInput): Promise<AiResult>;
}

// Used when the classifier throws or times out, so ticket creation never fails because of AI.
export const FALLBACK_AI_RESULT: AiResult = {
  type: 'UNCATEGORIZED',
  source: 'fallback',
};

export const DEFAULT_AI_TIMEOUT_MS = 2000;

/**
 * Runs the classifier with a time limit. Never throws:
 * any error or timeout returns FALLBACK_AI_RESULT.
 */
export async function safeClassify(
  classifier: AiClassifier,
  input: ClassifyInput,
  timeoutMs = DEFAULT_AI_TIMEOUT_MS,
): Promise<AiResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI classifier timed out after ${timeoutMs}ms`)), timeoutMs);
  });

  try {
    return await Promise.race([classifier.classify(input), timeout]);
  } catch (err) {
    console.warn('[ai] classification failed, using fallback:', (err as Error).message);
    return FALLBACK_AI_RESULT;
  } finally {
    clearTimeout(timer);
  }
}
