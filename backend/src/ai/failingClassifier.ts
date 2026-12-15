import type { AiResult } from '@app/shared';
import type { AiClassifier } from './aiClassifier.ts';

// Always fails. Used to demo and test the fallback path (AI_MODE=fail).
export class FailingClassifier implements AiClassifier {
  async classify(): Promise<AiResult> {
    throw new Error('AI service unavailable (simulated)');
  }
}
