import '@fontsource/press-start-2p/latin-400.css';
import './style.css';
import { startLoop } from './engine/loop';
import { Game } from './game/game';
import { LEVELS } from './game/levels';
import type { LevelId } from './game/levels/types';
import { LevelScene } from './game/scenes/levelScene';
import { TitleScene } from './game/scenes/titleScene';

async function main(): Promise<void> {
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing #game canvas');
  // Text is drawn on a canvas, so make sure the pixel font is ready first.
  await Promise.race([document.fonts.load('8px "Press Start 2P"'), new Promise((r) => setTimeout(r, 1500))]);
  const game = new Game(canvas);
  // Dev shortcut: ?level=cliffs jumps straight into a level.
  const level = new URLSearchParams(location.search).get('level');
  if (import.meta.env.DEV && level && level in LEVELS) {
    game.goto(() => new LevelScene(game, level as LevelId), true);
  } else {
    game.goto(() => new TitleScene(game), true);
  }
  if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;
  startLoop(
    (dt) => game.update(dt),
    () => game.render(),
  );
}

void main();
