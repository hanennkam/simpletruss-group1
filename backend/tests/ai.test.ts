import { describe, expect, it } from 'vitest';
import { FALLBACK_AI_RESULT, FailingClassifier, RuleBasedClassifier, safeClassify } from '../src/ai/index.ts';
import type { AiClassifier } from '../src/ai/index.ts';

const rules = new RuleBasedClassifier();
const classify = (title: string, description = '') => rules.classify({ title, description });

describe('RuleBasedClassifier', () => {
  it('tags broken things as BUG', async () => {
    expect((await classify('Outlook crashes', 'It crashes when I open attachments')).type).toBe('BUG');
    expect((await classify('Cannot connect to Wi-Fi')).type).toBe('BUG');
  });

  it('tags requests as FEATURE', async () => {
    expect((await classify('Please install Figma', 'I need Figma for design work')).type).toBe('FEATURE');
  });

  it('tags how-to as QUESTION', async () => {
    expect((await classify('VPN', 'How do I connect to the office VPN?')).type).toBe('QUESTION');
  });

  it('defaults to QUESTION when nothing matches, with source ai', async () => {
    expect(await classify('Hello', 'Just checking in')).toEqual({ type: 'QUESTION', source: 'ai' });
  });
});

describe('safeClassify', () => {
  const input = { title: 't', description: 'd' };

  it('returns the fallback when the classifier throws', async () => {
    expect(await safeClassify(new FailingClassifier(), input)).toEqual(FALLBACK_AI_RESULT);
  });

  it('returns the fallback when the classifier is too slow', async () => {
    const slow: AiClassifier = { classify: () => new Promise((r) => setTimeout(() => r({ type: 'BUG', source: 'ai' }), 200)) };
    expect(await safeClassify(slow, input, 20)).toEqual(FALLBACK_AI_RESULT);
  });
});
