import { create } from 'zustand';
import { evaluateFirstCaseAccusation, FIRST_CASE_TRACES } from '../../../../shared/src/firstCase';
import type { OrganizationId } from '../../../../shared/src/types';

export type Screen = 'menu' | 'cinematic' | 'game';
export type Locale = 'en' | 'fa';
export type MenuPanel = 'archive' | 'case' | 'controls' | 'settings' | null;
export type CaseOutcome = 'investigating' | 'solved' | 'failed';
type AccusationFeedback = 'locked' | 'incorrect' | 'already-accused' | null;

interface GameState {
  screen: Screen;
  locale: Locale;
  panel: MenuPanel;
  paused: boolean;
  mapOpen: boolean;
  evidenceBoardOpen: boolean;
  activeEvidenceId: string | null;
  nearbyEvidenceId: string | null;
  foundEvidenceIds: string[];
  accusedOrganizations: OrganizationId[];
  caseErrors: number;
  caseOutcome: CaseOutcome;
  accusationFeedback: AccusationFeedback;
  cinematicStartedAt: number;
  room: string;
  playerPosition: [number, number];
  zoom: number;
  reducedMotion: boolean;
  setScreen: (screen: Screen) => void;
  startCinematic: () => void;
  setLocale: (locale: Locale) => void;
  setPanel: (panel: MenuPanel) => void;
  setPaused: (paused: boolean) => void;
  setMapOpen: (mapOpen: boolean) => void;
  setEvidenceBoardOpen: (open: boolean) => void;
  setNearbyEvidence: (id: string | null) => void;
  inspectEvidence: (id: string) => void;
  discoverEvidence: (id: string) => void;
  accuseOrganization: (id: OrganizationId) => void;
  clearAccusationFeedback: () => void;
  setRoom: (room: string, position: [number, number]) => void;
  setZoom: (zoom: number) => void;
  setReducedMotion: (reduced: boolean) => void;
  resetSession: () => void;
}

const emptyCaseState = {
  evidenceBoardOpen: false,
  activeEvidenceId: null,
  nearbyEvidenceId: null,
  foundEvidenceIds: [] as string[],
  accusedOrganizations: [] as OrganizationId[],
  caseErrors: 0,
  caseOutcome: 'investigating' as CaseOutcome,
  accusationFeedback: null as AccusationFeedback,
};

export const useGameStore = create<GameState>((set, get) => ({
  screen: 'menu',
  locale: 'fa',
  panel: null,
  paused: false,
  mapOpen: false,
  ...emptyCaseState,
  cinematicStartedAt: 0,
  room: 'Entrance Vestibule',
  playerPosition: [0, 9.5],
  zoom: 13,
  reducedMotion: false,
  setScreen: (screen) => set({ screen, paused: false, panel: null, mapOpen: false }),
  startCinematic: () => set({ screen: 'cinematic', cinematicStartedAt: Date.now(), paused: false, panel: null, mapOpen: false }),
  setLocale: (locale) => set({ locale }),
  setPanel: (panel) => set({ panel }),
  setPaused: (paused) => set({ paused }),
  setMapOpen: (mapOpen) => set({ mapOpen }),
  setEvidenceBoardOpen: (evidenceBoardOpen) => set({ evidenceBoardOpen, activeEvidenceId: null, accusationFeedback: null }),
  setNearbyEvidence: (nearbyEvidenceId) => {
    if (get().nearbyEvidenceId !== nearbyEvidenceId) set({ nearbyEvidenceId });
  },
  inspectEvidence: (id) => {
    if (!FIRST_CASE_TRACES.some((trace) => trace.id === id)) return;
    set({ activeEvidenceId: id, evidenceBoardOpen: false });
  },
  discoverEvidence: (id) => {
    if (!FIRST_CASE_TRACES.some((trace) => trace.id === id)) return;
    const foundEvidenceIds = get().foundEvidenceIds;
    set({
      activeEvidenceId: id,
      evidenceBoardOpen: false,
      foundEvidenceIds: foundEvidenceIds.includes(id) ? foundEvidenceIds : [...foundEvidenceIds, id],
    });
  },
  accuseOrganization: (id) => {
    const state = get();
    if (state.accusedOrganizations.includes(id)) {
      set({ accusationFeedback: 'already-accused' });
      return;
    }
    const result = evaluateFirstCaseAccusation(id, state.foundEvidenceIds, state.caseErrors);
    if (result.status === 'locked') {
      set({ accusationFeedback: 'locked' });
      return;
    }
    const accusedOrganizations = [...state.accusedOrganizations, id];
    if (result.status === 'correct') {
      set({ accusedOrganizations, caseErrors: result.errors, caseOutcome: 'solved', evidenceBoardOpen: false, accusationFeedback: null });
      return;
    }
    set({
      accusedOrganizations,
      caseErrors: result.errors,
      caseOutcome: result.status === 'failed' ? 'failed' : 'investigating',
      evidenceBoardOpen: result.status !== 'failed',
      accusationFeedback: result.status === 'failed' ? null : 'incorrect',
    });
  },
  clearAccusationFeedback: () => set({ accusationFeedback: null }),
  setRoom: (room, playerPosition) => {
    const current = get();
    if (current.room !== room || Math.hypot(current.playerPosition[0] - playerPosition[0], current.playerPosition[1] - playerPosition[1]) > 0.12) {
      set({ room, playerPosition });
    }
  },
  setZoom: (zoom) => set({ zoom: Math.min(18, Math.max(9, zoom)) }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  resetSession: () => set({
    screen: 'menu',
    panel: null,
    paused: false,
    mapOpen: false,
    ...emptyCaseState,
    cinematicStartedAt: 0,
    room: 'Entrance Vestibule',
    playerPosition: [0, 9.5],
    zoom: 13,
  }),
}));
