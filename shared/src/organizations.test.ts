import { describe, expect, it } from 'vitest';
import { getOrganization, ORGANIZATIONS } from './organizations';

describe('organization canon', () => {
  it('defines the three original organizations with distinct identities', () => {
    expect(ORGANIZATIONS.map(({ id }) => id)).toEqual(['veil', 'archive', 'covenant']);
    expect(new Set(ORGANIZATIONS.map(({ color }) => color)).size).toBe(3);
    expect(ORGANIZATIONS.every(({ doctrine }) => doctrine.length > 20)).toBe(true);
  });

  it('returns the canonical organization and rejects unknown identifiers', () => {
    expect(getOrganization('archive').name).toBe('THE ARCHIVE');
    expect(() => getOrganization('ghost' as never)).toThrow('Unknown organization: ghost');
  });
});
