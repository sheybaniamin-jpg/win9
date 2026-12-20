import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from './gameStore';

const firstThree = ['entry-ledger', 'bell-fragment', 'catalogue-leaf'];

beforeEach(() => useGameStore.getState().resetSession());

describe('local investigation session', () => {
  it('records each physical trace once and opens its detail', () => {
    const store = useGameStore.getState();
    store.discoverEvidence('entry-ledger');
    useGameStore.getState().discoverEvidence('entry-ledger');
    expect(useGameStore.getState().foundEvidenceIds).toEqual(['entry-ledger']);
    expect(useGameStore.getState().activeEvidenceId).toBe('entry-ledger');
    useGameStore.getState().setEvidenceBoardOpen(true);
    expect(useGameStore.getState().activeEvidenceId).toBeNull();
    expect(useGameStore.getState().evidenceBoardOpen).toBe(true);
  });

  it('blocks early accusations, then resolves a correct case', () => {
    const store = useGameStore.getState();
    store.discoverEvidence('entry-ledger');
    store.discoverEvidence('bell-fragment');
    useGameStore.getState().accuseOrganization('covenant');
    expect(useGameStore.getState().accusationFeedback).toBe('locked');
    store.discoverEvidence('catalogue-leaf');
    useGameStore.getState().accuseOrganization('covenant');
    expect(useGameStore.getState().caseOutcome).toBe('solved');
  });

  it('ends after two distinct incorrect accusations', () => {
    for (const id of firstThree) useGameStore.getState().discoverEvidence(id);
    useGameStore.getState().accuseOrganization('veil');
    expect(useGameStore.getState().caseErrors).toBe(1);
    expect(useGameStore.getState().caseOutcome).toBe('investigating');
    useGameStore.getState().accuseOrganization('archive');
    expect(useGameStore.getState().caseErrors).toBe(2);
    expect(useGameStore.getState().caseOutcome).toBe('failed');
  });
});
