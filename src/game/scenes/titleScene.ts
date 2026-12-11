import type { Draw } from '../../engine/draw';
import { VIEW_H, VIEW_W } from '../../engine/renderer';
import { drawBackground, THEMES } from '../art/themes';
import type { Game } from '../game';
import { FlickSprite } from '../render/companions';
import { MapScene } from './mapScene';
import type { Scene } from './scene';

type Option = 'continue' | 'new' | 'controls';

/** Title screen with a tiny menu. */
export class TitleScene implements Scene {
  private time = 0;
  private index = 0;
  private confirmErase = false;
  private showControls = false;
  private readonly flick = new FlickSprite();

  constructor(private readonly game: Game) {}

  private get options(): Option[] {
    const hasProgress = this.game.save.flags.length > 0 || Object.keys(this.game.save.cleared).length > 0;
    return hasProgress ? ['continue', 'new', 'controls'] : ['new', 'controls'];
  }

  enter(): void {
    this.game.music('title');
  }

  update(dt: number): void {
    this.time += dt;
    this.flick.update(VIEW_W / 2 + 46 + Math.sin(this.time) * 6, 52 + Math.cos(this.time * 1.3) * 4, dt);
    const input = this.game.input;
    const options = this.options;

    if (this.showControls) {
      if (input.pressed('confirm') || input.pressed('back') || input.pressed('pause')) {
        this.showControls = false;
        this.game.sound('select');
      }
      return;
    }
    if (this.confirmErase) {
      if (input.pressed('confirm')) {
        this.game.resetSave();
        this.start();
      } else if (input.pressed('back') || input.pressed('pause')) {
        this.confirmErase = false;
        this.game.sound('select');
      }
      return;
    }
    if (input.pressed('down') || input.pressed('up')) {
      this.index = (this.index + (input.pressed('down') ? 1 : options.length - 1)) % options.length;
      this.game.sound('select');
    }
    this.index = Math.min(this.index, options.length - 1);
    if (input.pressed('confirm')) {
      const choice = options[this.index];
      if (choice === 'continue') this.start();
      if (choice === 'controls') {
        this.showControls = true;
        this.game.sound('select');
      }
      if (choice === 'new') {
        if (options.includes('continue')) {
          this.confirmErase = true;
          this.game.sound('select');
        } else {
          this.start();
        }
      }
    }
  }

  private start(): void {
    this.game.sound('confirm');
    this.game.goto(() => new MapScene(this.game));
  }

  drawWorld(d: Draw): void {
    drawBackground(d, THEMES.meadow, this.time * 8, 0, this.time, 11);
    // The (very small) mountain.
    d.poly([[90, 180], [160, 70], [230, 180]], '#8c6e5d');
    d.poly([[160, 70], [185, 110], [172, 104], [160, 112], [148, 102], [138, 106]], '#f4f8ff');
    d.poly([[0, 180], [0, 160], [80, 150], [160, 162], [240, 150], [320, 158], [320, 180]], '#5cbf4a');
    d.rect(158, 56, 1, 14, '#d9d2c3');
    d.sprite(this.game.art.flag[Math.floor(this.time * 4) % 2], 159, 56);
    const art = this.game.art;
    d.sprite(art.player.idle, VIEW_W / 2 + 30, 148);
    this.flick.draw(d, this.time);
  }

  drawUI(d: Draw): void {
    d.text('PEBBLE PEAK', VIEW_W / 2, 18, { size: 18, align: 'center', color: '#ffffff', shadow: '#3a2a52' });
    d.text("the world's smallest mountain", VIEW_W / 2, 42, { size: 5, align: 'center', color: '#3a2a52' });

    if (this.showControls) {
      this.drawControls(d);
      return;
    }
    if (this.confirmErase) {
      d.rect(50, 100, 220, 44, 'rgba(10,10,24,0.85)');
      d.text('Erase your save and start over?', VIEW_W / 2, 110, { size: 5, align: 'center', color: '#fff' });
      d.text('Z: YES     X: NO', VIEW_W / 2, 126, { size: 6, align: 'center', color: '#ffd23f' });
      return;
    }
    const labels: Record<Option, string> = { continue: 'Continue', new: 'New Game', controls: 'Controls' };
    d.rect(96, 96, 128, this.options.length * 13 + 12, 'rgba(10, 10, 24, 0.7)');
    this.options.forEach((opt, i) => {
      const sel = i === this.index;
      d.text(`${sel ? '> ' : '  '}${labels[opt]}`, 108, 104 + i * 13, { size: 7, color: sel ? '#ffd23f' : '#ffffff', shadow: '#1a1c2c' });
    });
    d.text('Z / SPACE to select', VIEW_W / 2, VIEW_H - 10, { size: 5, align: 'center', color: '#1a1c2c' });
  }

  private drawControls(d: Draw): void {
    d.rect(24, 54, VIEW_W - 48, 116, 'rgba(10,10,24,0.88)');
    const rows: [string, string][] = [
      ['Move', 'Arrows / WASD'],
      ['Jump', 'Z / Space / J'],
      ['Dash', 'X / K'],
      ['Grab, climb, sprint', 'C / Shift / L'],
      ['Pause', 'Esc / Enter'],
      ['Talk', 'Up (near friends)'],
      ['Mute', 'M'],
      ['Gamepad', 'A jump, B dash, LB/RB grab'],
    ];
    rows.forEach(([a, b], i) => {
      d.text(a, 34, 62 + i * 12, { size: 5, color: '#ffd23f' });
      d.text(b, 140, 62 + i * 12, { size: 5, color: '#ffffff' });
    });
    d.text('Z: back', VIEW_W / 2, 160, { size: 5, align: 'center', color: '#c8c0e0' });
  }
}
