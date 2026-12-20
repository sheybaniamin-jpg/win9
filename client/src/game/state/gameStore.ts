import { create } from 'zustand';

export type Screen = 'menu' | 'game';
export type Locale = 'en' | 'fa';
export type MenuPanel = 'archive' | 'case' | 'controls' | 'settings' | null;

interface GameState {
  screen: Screen;
  locale: Locale;
  panel: MenuPanel;
  paused: boolean;
  mapOpen: boolean;
  room: string;
  playerPosition: [number, number];
  zoom: number;
  reducedMotion: boolean;
  setScreen: (screen: Screen) => void;
  setLocale: (locale: Locale) => void;
  setPanel: (panel: MenuPanel) => void;
  setPaused: (paused: boolean) => void;
  setMapOpen: (mapOpen: boolean) => void;
  setRoom: (room: string, position: [number, number]) => void;
  setZoom: (zoom: number) => void;
  setReducedMotion: (reduced: boolean) => void;
  resetSession: () => void;
}

export const useGameStore = create<GameState>((set) => ({
  screen: 'menu',
  locale: 'en',
  panel: null,
  paused: false,
  mapOpen: false,
  room: 'Entrance Vestibule',
  playerPosition: [0, 9.5],
  zoom: 13,
  reducedMotion: false,
  setScreen: (screen) => set({ screen, paused: false, panel: null, mapOpen: false }),
  setLocale: (locale) => set({ locale }),
  setPanel: (panel) => set({ panel }),
  setPaused: (paused) => set({ paused }),
  setMapOpen: (mapOpen) => set({ mapOpen }),
  setRoom: (room, playerPosition) => set({ room, playerPosition }),
  setZoom: (zoom) => set({ zoom: Math.min(18, Math.max(9, zoom)) }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  resetSession: () => set({
    screen: 'menu',
    panel: null,
    paused: false,
    mapOpen: false,
    room: 'Entrance Vestibule',
    playerPosition: [0, 9.5],
    zoom: 13,
  }),
}));
