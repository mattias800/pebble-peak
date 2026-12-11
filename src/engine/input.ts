/**
 * Input handling.
 *
 * Raw devices (keyboard, gamepad) are reduced each frame to a set of held
 * {@link Action}s. {@link ActionState} turns that into held / pressed /
 * released queries. Game logic only ever sees {@link Controls}, which makes it
 * trivial to drive from tests with a scripted input.
 */

export type Action =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'dash'
  | 'grab'
  | 'confirm'
  | 'back'
  | 'pause'
  | 'mute';

export interface Controls {
  /** True while the action is held. */
  down(action: Action): boolean;
  /** True only on the frame the action went down. */
  pressed(action: Action): boolean;
  /** True only on the frame the action went up. */
  released(action: Action): boolean;
  /** Horizontal axis: -1, 0 or 1. */
  readonly moveX: number;
  /** Vertical axis: -1 (up), 0 or 1 (down). */
  readonly moveY: number;
}

const ALL_ACTIONS: readonly Action[] = [
  'left', 'right', 'up', 'down', 'jump', 'dash', 'grab', 'confirm', 'back', 'pause', 'mute',
];

/** Frame-to-frame edge detection over a set of held actions. */
export class ActionState implements Controls {
  private held = new Set<Action>();
  private prev = new Set<Action>();

  step(nowHeld: Iterable<Action>): void {
    this.prev = this.held;
    this.held = new Set(nowHeld);
  }

  down(action: Action): boolean {
    return this.held.has(action);
  }

  pressed(action: Action): boolean {
    return this.held.has(action) && !this.prev.has(action);
  }

  released(action: Action): boolean {
    return !this.held.has(action) && this.prev.has(action);
  }

  get moveX(): number {
    return (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
  }

  get moveY(): number {
    return (this.down('down') ? 1 : 0) - (this.down('up') ? 1 : 0);
  }
}

const KEY_MAP: Record<string, Action[]> = {
  ArrowLeft: ['left'],
  ArrowRight: ['right'],
  ArrowUp: ['up'],
  ArrowDown: ['down'],
  KeyA: ['left'],
  KeyD: ['right'],
  KeyW: ['up'],
  KeyS: ['down'],
  KeyZ: ['jump', 'confirm'],
  Space: ['jump', 'confirm'],
  KeyJ: ['jump', 'confirm'],
  KeyX: ['dash', 'back'],
  KeyK: ['dash', 'back'],
  KeyC: ['grab'],
  KeyL: ['grab'],
  ShiftLeft: ['grab'],
  ShiftRight: ['grab'],
  Enter: ['confirm', 'pause'],
  Escape: ['pause', 'back'],
  KeyP: ['pause'],
  KeyM: ['mute'],
};

/** Standard gamepad mapping (https://w3c.github.io/gamepad/#remapping). */
const PAD_BUTTONS: Record<number, Action[]> = {
  0: ['jump', 'confirm'],
  1: ['dash', 'back'],
  2: ['dash'],
  3: ['grab'],
  4: ['grab'],
  5: ['grab'],
  6: ['grab'],
  7: ['grab'],
  8: ['back'],
  9: ['pause'],
  12: ['up'],
  13: ['down'],
  14: ['left'],
  15: ['right'],
};

const STICK_DEADZONE = 0.4;

/** Reads keyboard + gamepads and feeds an {@link ActionState}. */
export class DeviceInput extends ActionState {
  private keys = new Set<string>();
  /** Called on the first user gesture (needed to unlock WebAudio). */
  onFirstGesture: (() => void) | null = null;

  constructor(target: Window = window) {
    super();
    target.addEventListener('keydown', (e) => {
      if (KEY_MAP[e.code]) e.preventDefault();
      this.keys.add(e.code);
      this.gesture();
    });
    target.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    target.addEventListener('blur', () => this.keys.clear());
    target.addEventListener('pointerdown', () => this.gesture());
  }

  private gesture(): void {
    if (this.onFirstGesture) {
      const cb = this.onFirstGesture;
      this.onFirstGesture = null;
      cb();
    }
  }

  poll(): void {
    const held = new Set<Action>();
    for (const code of this.keys) {
      for (const a of KEY_MAP[code] ?? []) held.add(a);
    }
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      pad.buttons.forEach((b, i) => {
        if (b.pressed) for (const a of PAD_BUTTONS[i] ?? []) held.add(a);
      });
      const [ax = 0, ay = 0] = pad.axes;
      if (ax < -STICK_DEADZONE) held.add('left');
      if (ax > STICK_DEADZONE) held.add('right');
      if (ay < -STICK_DEADZONE) held.add('up');
      if (ay > STICK_DEADZONE) held.add('down');
      if (pad.buttons.some((b) => b.pressed)) this.gesture();
    }
    this.step(held);
  }
}

/** Input driven by code: used by tests and cutscenes. */
export class ScriptedInput extends ActionState {
  private next = new Set<Action>();

  hold(...actions: Action[]): this {
    for (const a of actions) this.next.add(a);
    return this;
  }

  release(...actions: Action[]): this {
    for (const a of actions) this.next.delete(a);
    return this;
  }

  releaseAll(): this {
    this.next.clear();
    return this;
  }

  /** Advance one frame with the currently held set. */
  tick(): void {
    this.step(this.next);
  }
}

export { ALL_ACTIONS };
