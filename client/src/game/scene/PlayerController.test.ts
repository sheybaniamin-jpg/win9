import { describe, expect, it } from 'vitest';
import { roomForPosition } from './PlayerController';

describe('mansion room boundaries', () => {
  it('maps the five walkable regions to stable names', () => {
    expect(roomForPosition(0, 9.2)).toBe('Entrance Vestibule');
    expect(roomForPosition(0, 0)).toBe('Grand Hall');
    expect(roomForPosition(-10, 0)).toBe('The Library');
    expect(roomForPosition(10, 0)).toBe('East Foyer');
    expect(roomForPosition(0, -9)).toBe('North Gallery');
  });

  it('keeps the center hall at its inner door thresholds', () => {
    expect(roomForPosition(8.3, 0)).toBe('Grand Hall');
    expect(roomForPosition(-8.3, 0)).toBe('Grand Hall');
    expect(roomForPosition(0, -7.2)).toBe('Grand Hall');
    expect(roomForPosition(0, 7.2)).toBe('Grand Hall');
  });
});
