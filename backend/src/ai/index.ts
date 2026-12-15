import type { AiClassifier } from './aiClassifier.ts';
import { FailingClassifier } from './failingClassifier.ts';
import { RuleBasedClassifier } from './ruleBasedClassifier.ts';

export * from './aiClassifier.ts';
export { RuleBasedClassifier, FailingClassifier };

/** AI_MODE=fail simulates an AI outage for the demo. Default: rule-based. */
export function createClassifierFromEnv(mode = process.env.AI_MODE): AiClassifier {
  if (mode === 'fail') {
    console.warn('[ai] AI_MODE=fail: every classification will fall back to UNCATEGORIZED');
    return new FailingClassifier();
  }
  return new RuleBasedClassifier();
}
