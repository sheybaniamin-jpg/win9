import type { Organization } from './types';

/** Canonical, deliberately morally ambiguous faction identities used by clients and servers. */
export const ORGANIZATIONS: readonly Organization[] = [
  {
    id: 'veil',
    name: 'THE VEIL',
    epithet: 'Containment Division',
    doctrine: 'Some truths are safer when they remain behind a locked door.',
    color: '#9b8274',
  },
  {
    id: 'archive',
    name: 'THE ARCHIVE',
    epithet: 'Society for Unquiet History',
    doctrine: 'A truth buried is still a truth—and someone will pay for it.',
    color: '#87a4a0',
  },
  {
    id: 'covenant',
    name: 'THE COVENANT',
    epithet: 'Keepers of the Threshold',
    doctrine: 'The house is not a prison. It is a promise that must be kept.',
    color: '#ad8d68',
  },
] as const;

export function getOrganization(id: Organization['id']): Organization {
  const organization = ORGANIZATIONS.find((entry) => entry.id === id);
  if (!organization) throw new Error(`Unknown organization: ${id}`);
  return organization;
}
