export type OrganizationId = 'veil' | 'archive' | 'covenant';

export interface Organization {
  readonly id: OrganizationId;
  readonly name: string;
  readonly epithet: string;
  readonly doctrine: string;
  readonly color: string;
}

export interface PlayerSnapshot {
  readonly id: string;
  readonly displayName: string;
  readonly organizationId: OrganizationId;
  readonly isAlive: boolean;
  readonly ready: boolean;
}

export interface EvidenceRecord {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly reliability: 'uncertain' | 'corroborated' | 'verified';
  readonly discoveredBy: string;
  readonly discoveredAt: number;
}

export interface MissionStage {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly objectiveKey: string;
}

export interface MatchNarrative {
  readonly incidentTitle: string;
  readonly opening: string;
  readonly centralMystery: string;
  readonly stageIds: readonly string[];
  readonly seed: string;
}
