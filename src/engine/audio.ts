/**
 * Tiny WebAudio synthesizer: sound effects are generated on the fly and music
 * is a step sequencer over note-name patterns. No audio files needed.
 */

export interface ToneSpec {
  type?: OscillatorType;
  freq: number;
  /** Frequency at the end of the sound (linear-exponential slide). */
  to?: number;
  dur: number;
  vol?: number;
  delay?: number;
  /** Seconds of attack. */
  attack?: number;
}

export interface NoiseSpec {
  dur: number;
  vol?: number;
  delay?: number;
  /** Lowpass cutoff in Hz. */
  cutoff?: number;
  /** Cutoff at the end, for sweeps. */
  cutoffTo?: number;
}

export type SoundRecipe = (s: Synth) => void;

/** A song: equal-length channels of space-separated tokens, one token per 8th note. */
export interface Song {
  bpm: number;
  lead: string;
  bass: string;
  drums?: string;
  /** Lead waveform. */
  leadWave?: OscillatorType;
  leadVol?: number;
  /** Repeat the lead an octave down at low volume for a fuller sound. */
  leadEcho?: boolean;
}

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C#4" -> Hz. Returns null for rests and holds. */
export function noteToFreq(token: string): number | null {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(token);
  if (!m) return null;
  let semis = NOTE_INDEX[m[1]];
  if (m[2] === '#') semis++;
  if (m[2] === 'b') semis--;
  const midi = (Number(m[3]) + 1) * 12 + semis;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface ParsedNote {
  /** Step index the note starts on. */
  step: number;
  /** Length in steps. */
  len: number;
  token: string;
}

/** Turns "C4 . . E4 - G4" into notes with lengths ('.' extends, '-' rests). */
export function parsePattern(pattern: string): { notes: ParsedNote[]; steps: number } {
  const tokens = pattern.trim().split(/\s+/);
  const notes: ParsedNote[] = [];
  let current: ParsedNote | null = null;
  tokens.forEach((tok, i) => {
    if (tok === '.') {
      if (current) current.len++;
      return;
    }
    current = null;
    if (tok === '-') return;
    current = { step: i, len: 1, token: tok };
    notes.push(current);
  });
  return { notes, steps: tokens.length };
}

/** Low-level voice helpers shared by sound effects and the sequencer. */
export class Synth {
  private noiseBuffer: AudioBuffer;

  constructor(
    readonly ctx: AudioContext,
    readonly out: AudioNode,
  ) {
    const len = ctx.sampleRate;
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  tone(spec: ToneSpec, at = this.ctx.currentTime, dest: AudioNode = this.out): void {
    const { type = 'square', freq, to, dur, vol = 0.2, delay = 0, attack = 0.005 } = spec;
    const t0 = at + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(spec: NoiseSpec, at = this.ctx.currentTime, dest: AudioNode = this.out): void {
    const { dur, vol = 0.2, delay = 0, cutoff = 4000, cutoffTo } = spec;
    const t0 = at + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t0);
    if (cutoffTo !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(20, cutoffTo), t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(dest);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.02);
  }
}

const LOOKAHEAD = 0.25;

class Sequencer {
  private song: Song | null = null;
  private lead: ParsedNote[] = [];
  private bass: ParsedNote[] = [];
  private drums: string[] = [];
  private steps = 0;
  private step = 0;
  private nextTime = 0;

  constructor(
    private readonly synth: Synth,
    private readonly out: AudioNode,
  ) {}

  play(song: Song | null): void {
    this.song = song;
    if (!song) return;
    const lead = parsePattern(song.lead);
    const bass = parsePattern(song.bass);
    this.lead = lead.notes;
    this.bass = bass.notes;
    this.drums = (song.drums ?? '').trim().split(/\s+/).filter(Boolean);
    this.steps = Math.max(lead.steps, bass.steps);
    this.step = 0;
    this.nextTime = this.synth.ctx.currentTime + 0.05;
  }

  update(): void {
    const song = this.song;
    if (!song || this.steps === 0) return;
    const stepDur = 60 / song.bpm / 2;
    const now = this.synth.ctx.currentTime;
    if (this.nextTime < now - 0.5) this.nextTime = now + 0.05; // tab was asleep
    while (this.nextTime < now + LOOKAHEAD) {
      this.scheduleStep(this.step, this.nextTime, stepDur, song);
      this.step = (this.step + 1) % this.steps;
      this.nextTime += stepDur;
    }
  }

  private scheduleStep(step: number, t: number, stepDur: number, song: Song): void {
    for (const n of this.lead) {
      if (n.step !== step) continue;
      const f = noteToFreq(n.token);
      if (!f) continue;
      const dur = n.len * stepDur * 0.95;
      const vol = song.leadVol ?? 0.07;
      this.synth.tone({ type: song.leadWave ?? 'square', freq: f, dur, vol, attack: 0.01 }, t, this.out);
      if (song.leadEcho) {
        this.synth.tone({ type: 'triangle', freq: f / 2, dur, vol: vol * 0.8, attack: 0.01 }, t + stepDur * 0.5, this.out);
      }
    }
    for (const n of this.bass) {
      if (n.step !== step) continue;
      const f = noteToFreq(n.token);
      if (!f) continue;
      this.synth.tone({ type: 'triangle', freq: f, dur: n.len * stepDur * 0.9, vol: 0.16, attack: 0.005 }, t, this.out);
    }
    const drumCount = this.drums.length;
    const d = drumCount ? this.drums[step % drumCount] : '-';
    if (d === 'k') this.synth.tone({ type: 'sine', freq: 140, to: 40, dur: 0.12, vol: 0.3 }, t, this.out);
    if (d === 's') this.synth.noise({ dur: 0.1, vol: 0.12, cutoff: 3000 }, t, this.out);
    if (d === 'h') this.synth.noise({ dur: 0.03, vol: 0.05, cutoff: 9000 }, t, this.out);
  }
}

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private synth: Synth | null = null;
  private sequencer: Sequencer | null = null;
  private master: GainNode | null = null;
  private pendingSong: Song | null = null;
  private muted = false;

  constructor(private readonly recipes: Record<string, SoundRecipe>) {}

  /** Must be called from a user gesture. Safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.6;
    this.master.connect(this.ctx.destination);
    const musicBus = this.ctx.createGain();
    musicBus.gain.value = 0.7;
    musicBus.connect(this.master);
    this.synth = new Synth(this.ctx, this.master);
    this.sequencer = new Sequencer(this.synth, musicBus);
    this.sequencer.play(this.pendingSong);
  }

  play(name: string): void {
    if (!this.synth || this.muted) return;
    const recipe = this.recipes[name];
    if (recipe) recipe(this.synth);
  }

  music(song: Song | null): void {
    if (song === this.pendingSong) return;
    this.pendingSong = song;
    this.sequencer?.play(song);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.6;
    return this.muted;
  }

  update(): void {
    this.sequencer?.update();
  }
}
