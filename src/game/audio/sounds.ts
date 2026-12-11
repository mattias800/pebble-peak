import type { SoundRecipe } from '../../engine/audio';

/** Every sound effect in the game, synthesized from scratch. */
export const SOUNDS = {
  jump: (s) => s.tone({ type: 'square', freq: 260, to: 520, dur: 0.12, vol: 0.12 }),
  wallJump: (s) => {
    s.tone({ type: 'square', freq: 300, to: 620, dur: 0.1, vol: 0.12 });
    s.noise({ dur: 0.05, vol: 0.08, cutoff: 2000 });
  },
  dash: (s) => {
    s.noise({ dur: 0.25, vol: 0.25, cutoff: 6000, cutoffTo: 400 });
    s.tone({ type: 'sawtooth', freq: 180, to: 60, dur: 0.2, vol: 0.08 });
  },
  land: (s) => s.noise({ dur: 0.06, vol: 0.08, cutoff: 900 }),
  stomp: (s) => {
    s.tone({ type: 'square', freq: 520, to: 140, dur: 0.12, vol: 0.15 });
    s.noise({ dur: 0.08, vol: 0.1, cutoff: 1500 });
  },
  coin: (s) => {
    s.tone({ type: 'square', freq: 988, dur: 0.07, vol: 0.09 });
    s.tone({ type: 'square', freq: 1319, dur: 0.25, vol: 0.09, delay: 0.07 });
  },
  bump: (s) => s.tone({ type: 'triangle', freq: 180, to: 90, dur: 0.1, vol: 0.25 }),
  death: (s) => {
    s.noise({ dur: 0.5, vol: 0.3, cutoff: 3000, cutoffTo: 100 });
    s.tone({ type: 'square', freq: 440, to: 55, dur: 0.45, vol: 0.12 });
  },
  respawn: (s) => {
    s.tone({ type: 'triangle', freq: 330, to: 660, dur: 0.2, vol: 0.12 });
    s.tone({ type: 'triangle', freq: 495, to: 990, dur: 0.2, vol: 0.08, delay: 0.08 });
  },
  berry: (s) => {
    [784, 988, 1175].forEach((f, i) => s.tone({ type: 'triangle', freq: f, dur: 0.12, vol: 0.14, delay: i * 0.06 }));
  },
  berryGet: (s) => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => s.tone({ type: 'square', freq: f, dur: 0.18, vol: 0.08, delay: i * 0.07 }));
  },
  spring: (s) => s.tone({ type: 'square', freq: 200, to: 900, dur: 0.18, vol: 0.12 }),
  crystal: (s) => {
    s.tone({ type: 'sine', freq: 1200, to: 2400, dur: 0.15, vol: 0.12 });
    s.tone({ type: 'triangle', freq: 600, dur: 0.2, vol: 0.08, delay: 0.05 });
  },
  crumble: (s) => s.noise({ dur: 0.2, vol: 0.12, cutoff: 1200, cutoffTo: 300 }),
  select: (s) => s.tone({ type: 'square', freq: 660, dur: 0.05, vol: 0.08 }),
  confirm: (s) => {
    s.tone({ type: 'square', freq: 660, dur: 0.06, vol: 0.1 });
    s.tone({ type: 'square', freq: 990, dur: 0.12, vol: 0.1, delay: 0.06 });
  },
  blip: (s) => s.tone({ type: 'square', freq: 520 + Math.random() * 120, dur: 0.03, vol: 0.04 }),
  message: (s) => {
    s.tone({ type: 'triangle', freq: 880, dur: 0.08, vol: 0.12 });
    s.tone({ type: 'triangle', freq: 660, dur: 0.12, vol: 0.12, delay: 0.08 });
  },
  key: (s) => {
    [1047, 1319, 1568, 2093].forEach((f, i) => s.tone({ type: 'triangle', freq: f, dur: 0.1, vol: 0.1, delay: i * 0.05 }));
  },
  unlock: (s) => {
    s.noise({ dur: 0.3, vol: 0.15, cutoff: 800 });
    [392, 523, 659, 784].forEach((f, i) => s.tone({ type: 'square', freq: f, dur: 0.2, vol: 0.08, delay: 0.15 + i * 0.1 }));
  },
  switch: (s) => {
    s.tone({ type: 'square', freq: 120, to: 40, dur: 0.4, vol: 0.2 });
    s.noise({ dur: 0.5, vol: 0.2, cutoff: 1500, cutoffTo: 100 });
  },
  clear: (s) => {
    const notes = [523, 659, 784, 1047, 0, 784, 1047];
    notes.forEach((f, i) => {
      if (f) s.tone({ type: 'square', freq: f, dur: i === notes.length - 1 ? 0.6 : 0.14, vol: 0.1, delay: i * 0.12 });
    });
    [262, 330, 392, 523].forEach((f, i) => s.tone({ type: 'triangle', freq: f, dur: 0.3, vol: 0.12, delay: i * 0.24 }));
  },
  mapStep: (s) => s.tone({ type: 'triangle', freq: 440, dur: 0.03, vol: 0.06 }),
  reveal: (s) => s.tone({ type: 'triangle', freq: 880 + Math.random() * 200, dur: 0.05, vol: 0.06 }),
  pause: (s) => {
    s.tone({ type: 'square', freq: 440, dur: 0.06, vol: 0.08 });
    s.tone({ type: 'square', freq: 330, dur: 0.08, vol: 0.08, delay: 0.06 });
  },
} satisfies Record<string, SoundRecipe>;

export type SoundName = keyof typeof SOUNDS;
