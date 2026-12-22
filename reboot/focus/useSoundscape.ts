import { useEffect } from 'react';
import { Platform } from 'react-native';
import type { FocusSoundscapeId } from '@/reboot/store/useRebootSession';

function playSoundscape(ctx: AudioContext, soundscape: FocusSoundscapeId) {
  const master = ctx.createGain();
  master.gain.value = 0.055;
  master.connect(ctx.destination);

  if (soundscape === 'hum') {
    const low = ctx.createOscillator();
    const high = ctx.createOscillator();
    const highGain = ctx.createGain();
    low.type = 'sine';
    high.type = 'triangle';
    low.frequency.value = 110;
    high.frequency.value = 164.81;
    highGain.gain.value = 0.35;
    low.connect(master);
    high.connect(highGain);
    highGain.connect(master);
    low.start();
    high.start();
    return;
  }

  const rain = soundscape === 'rain';
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const output = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < output.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + (rain ? 0.06 : 0.025) * white) / (rain ? 1.06 : 1.025);
    output[i] = last * (rain ? 2.4 : 3.2);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = rain ? 'bandpass' : 'lowpass';
  filter.frequency.value = rain ? 1100 : 380;
  filter.Q.value = rain ? 0.7 : 0.5;
  noise.connect(filter);
  filter.connect(master);
  noise.start();
}

/** Synthesized ambient sound for the browser. Silent on native and when blocked. */
export function useSoundscape(soundscape: FocusSoundscapeId) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || soundscape === 'silent') {
      return undefined;
    }
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return undefined;
    let ctx: AudioContext | null = null;
    try {
      ctx = new Ctx();
      playSoundscape(ctx, soundscape);
    } catch {
      // The browser refused audio; the timer does not depend on it.
    }
    return () => {
      // Closing the context stops and releases every node in it.
      void ctx?.close().catch(() => undefined);
    };
  }, [soundscape]);
}
