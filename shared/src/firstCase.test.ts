import { describe, expect, it } from 'vitest';
import { evaluateFirstCaseAccusation, FIRST_CASE_TRACES } from './firstCase';

describe('The Silent Bell case', () => {
  it('requires three distinct, known traces before an accusation', () => {
    expect(evaluateFirstCaseAccusation('covenant', [], 0).status).toBe('locked');
    expect(evaluateFirstCaseAccusation('covenant', ['entry-ledger', 'entry-ledger', 'fake'], 0).status).toBe('locked');
    expect(evaluateFirstCaseAccusation('covenant', FIRST_CASE_TRACES.slice(0, 3).map(({ id }) => id), 0).status).toBe('correct');
  });

  it('allows one mistaken accusation but ends the case after the second', () => {
    const ids = FIRST_CASE_TRACES.slice(0, 3).map(({ id }) => id);
    expect(evaluateFirstCaseAccusation('veil', ids, 0)).toEqual({ status: 'incorrect', errors: 1 });
    expect(evaluateFirstCaseAccusation('archive', ids, 1)).toEqual({ status: 'failed', errors: 2 });
  });
});
