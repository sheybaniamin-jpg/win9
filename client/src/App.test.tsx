// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { useGameStore } from './game/state/gameStore';

vi.mock('./game/scene/GameViewport', () => ({
  GameViewport: () => <div data-testid="scene-stub">Scene</div>,
}));

describe('menu and session button flows', () => {
  beforeEach(() => {
    useGameStore.getState().resetSession();
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: vi.fn().mockResolvedValue(undefined) });
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: vi.fn() });
  });
  afterEach(() => cleanup());

  it('opens and closes the organization archive from the menu', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'سازمان‌ها' }));
    expect(screen.getByRole('dialog').textContent).toContain('سه پاسخ');
    expect(screen.getByRole('dialog').textContent).toContain('THE VEIL');
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the case, controls and settings panels', () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: /پرونده را بخوان/ })[0]);
    expect(screen.getByRole('dialog').textContent).toContain('ناقوس خاموش');
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }));
    fireEvent.click(screen.getByRole('button', { name: 'راهنمای میدانی' }));
    expect(screen.getByRole('dialog').textContent).toContain('تابلوی شواهد');
    fireEvent.click(screen.getByRole('button', { name: 'بستن' }));
    fireEvent.click(screen.getByRole('button', { name: 'تنظیمات' }));
    expect(screen.getByRole('dialog').textContent).toContain('زبان');
  });

  it('starts the cinematic, skips to play, and opens the evidence board', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /ورود به بال شرقی/ }));
    expect(await screen.findByText('خانه به‌خاطر می‌سپارد.')).toBeTruthy();
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /رد کردن میان‌پرده/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: /تابلوی شواهد/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /تابلوی شواهد/ }));
    expect(screen.getByRole('dialog').textContent).toContain('تابلوی شواهد');
  });
});
