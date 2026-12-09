import { Platform } from 'react-native';

/**
 * Lightweight Web Audio completion chime (RA-FOC-04) — zero external audio
 * assets required. Fails silently when Web Audio is unavailable or blocked by
 * autoplay policy.
 */
export function playFocusCompletionChime(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 pleasant triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      gain.gain.setValueAtTime(0.001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.12 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.36);
    });
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Non-fatal: browser autoplay or missing audio hardware.
  }
}

type WakeLockSentinelLike = { release: () => Promise<void> };

/**
 * Acquire a Web Screen Wake Lock while a Focus session is actively running
 * (RA-FOC-04). Returns a release function that is always safe to call.
 */
export async function acquireFocusWakeLock(): Promise<() => void> {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') {
    return () => {};
  }
  const wakeLock = (
    navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    }
  ).wakeLock;
  if (!wakeLock?.request) return () => {};
  try {
    const sentinel = await wakeLock.request('screen');
    return () => {
      void sentinel.release().catch(() => {});
    };
  } catch {
    return () => {};
  }
}
