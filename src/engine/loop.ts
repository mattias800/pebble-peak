/** Simulation rate. All game logic runs in fixed steps of 1/60 s. */
export const STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;

/**
 * Fixed-timestep game loop: `update` runs at exactly 60 Hz regardless of the
 * display refresh rate, `render` runs once per animation frame.
 */
export function startLoop(update: (dt: number) => void, render: () => void): () => void {
  let last = performance.now();
  let acc = 0;
  let handle = 0;

  const frame = (now: number) => {
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    let steps = 0;
    while (acc >= STEP && steps < MAX_STEPS_PER_FRAME) {
      update(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) acc = 0;
    render();
    handle = requestAnimationFrame(frame);
  };
  handle = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(handle);
}
