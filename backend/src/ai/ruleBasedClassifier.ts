import type { AiResult, TicketType } from '@app/shared';
import type { AiClassifier, ClassifyInput } from './aiClassifier.ts';

type Category = Exclude<TicketType, 'UNCATEGORIZED'>;

// Keyword rules: each match adds one point to that category. Highest score wins.
const RULES: Record<Category, RegExp[]> = {
  BUG: [
    /\berror\b/, /\bcrash(es|ed|ing)?\b/, /\bbroken\b/, /\bnot working\b/, /\bdoes ?n[o']?t work\b/,
    /\bcan'?t\b/, /\bcannot\b/, /\bunable\b/, /\bfail(s|ed|ing|ure)?\b/, /\bbug\b/, /\bdown\b/,
    /\bslow\b/, /\bfreez(e|es|ing)\b/, /\bstuck\b/, /\bwon'?t\b/, /\bkeeps?\b/, /\bblank\b/,
  ],
  FEATURE: [
    /\brequest(ing)?\b/, /\binstall(ation)?\b/, /\bnew\b/, /\badd\b/, /\bneed\b/, /\baccess to\b/,
    /\bupgrade\b/, /\bwould like\b/, /\bset ?up\b/, /\bprovide\b/, /\benable\b/, /\blicen[cs]e\b/,
  ],
  QUESTION: [
    /\bhow\b/, /\bwhat\b/, /\bwhere\b/, /\bwhy\b/, /\bwhen\b/, /\bcan i\b/, /\bis it possible\b/,
    /\?/, /\bwho\b/, /\bguide\b/,
  ],
};

// Tie-break order: a broken thing matters more than a request, a request more than a question.
const PRIORITY: Category[] = ['BUG', 'FEATURE', 'QUESTION'];

export class RuleBasedClassifier implements AiClassifier {
  async classify({ title, description }: ClassifyInput): Promise<AiResult> {
    const text = `${title} ${description}`.toLowerCase();

    let best: Category = 'QUESTION'; // no keyword at all: treat as a general enquiry
    let bestScore = 0;
    for (const category of PRIORITY) {
      const score = RULES[category].filter((re) => re.test(text)).length;
      if (score > bestScore) {
        best = category;
        bestScore = score;
      }
    }
    return { type: best, source: 'ai' };
  }
}
