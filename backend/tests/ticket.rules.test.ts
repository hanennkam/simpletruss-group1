import { describe, expect, it } from 'vitest';
import { canTransition } from '../src/services/ticket.rules.ts';

describe('status transition rule', () => {
  it.each([
    ['OPEN', 'IN_PROGRESS'],
    ['IN_PROGRESS', 'COMPLETED'],
    ['IN_PROGRESS', 'OPEN'],
  ] as const)('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    ['OPEN', 'COMPLETED'],
    ['OPEN', 'OPEN'],
    ['COMPLETED', 'OPEN'],
    ['COMPLETED', 'IN_PROGRESS'],
  ] as const)('rejects %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });
});
