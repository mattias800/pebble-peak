# Pebble Peak

*The world's smallest mountain: a tiny platformer about a small climber, a nervous ember, and a very short walk to the top.*

Pebble Peak combines an **overworld map adventure** with **precision climbing**:

- **Overworld map** you walk around: level dots, paths that draw themselves in as you unlock them, and a level with a **secret exit** (find the key, open the keyhole) that leads to a hidden area.
- **Big switch**: pressing it in the hidden grotto turns the dotted blocks solid across the whole mountain, which opens shortcuts and starfruit on the ridge.
- **Tight movement**: variable jump height, coyote time, jump buffering, an **8-direction dash** that refills when you land, **wall grab, climb (with stamina), wall jumps**, super/hyper dash-jumps, sprinting (hold grab while running) and slippery ice.
- **Platforming staples**: stomp critters (a stomp also refills your dash), prize blocks you bump for coins, message blocks with tips, one-way platforms, springs, crumbling blocks, dash crystals, spikes, and a goal gate with a bonus tape.
- **Screen-by-screen rooms** with instant respawn at the room's checkpoint, a death counter, and **starfruit** collectibles that only count once you land safely while carrying them.
- **Story told in dialogue** with portraits: Pim climbs Pebble Peak with Flick, an ember spirit who says every worry out loud. You meet Moss the cartographer at camp and Wren, a traveller stuck on the cliffs. The final climb runs ahead of rising fog to the summit.

The whole world is 5 levels (one of them secret) on one tiny island. You can finish it in about 15-30 minutes.

## Play

- **Online:** https://mattias800.github.io/pebble-peak/
- **Locally:** `npm install && npm run dev`, then open the printed URL.

### Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move | Arrows / WASD | D-pad / left stick |
| Jump | Z / Space / J | A |
| Dash | X / K | B / X |
| Grab, climb, sprint | C / Shift / L | Y / shoulders / triggers |
| Talk | Up (next to someone) | Up |
| Pause | Esc / Enter | Start |
| Mute | M | |

## Development

```sh
npm install
npm run dev          # dev server; add ?level=cliffs to jump straight into a level
npm test             # level validation, sprite data, headless physics, save/map logic
npm run typecheck
npm run build        # static site in dist/ (deployed to GitHub Pages by CI)
npm run build:single # one self-contained dist-single/index.html you can open from disk
```

TypeScript + Vite, no game engine: a small custom engine on top of Canvas 2D and WebAudio.

```
src/
  engine/        input (keyboard/gamepad/scripted), fixed-step loop, renderer, draw helpers, synth audio
  game/
    constants.ts movement tuning (all physics numbers live here)
    world/       level grid + rooms (levelMap), tiles, particles, World simulation (rooms, deaths, camera)
    entities/    Player (state machine: normal/climb/dash), critters, pickups, props, spawn table
    levels/      one ASCII-map file per level; see world/tiles.ts for the legend
    map/         overworld nodes, paths and unlock rules
    story/       all dialogue
    art/         pixel art as text (sprites.ts), rasterizer (art.ts), themes, tile and background drawing
    render/      world renderer, scarf and Flick companions
    scenes/      title, map, level, ending
    ui/          dialogue box, message box, HUD
    audio/       sound effects, synth music, file-music player
tests/
```

The simulation (`world/`, `entities/`) never touches the DOM, so tests drive the real game logic headlessly with `ScriptedInput`.

### Adding a level

1. Create `src/game/levels/<id>.ts` with one or more rooms of ASCII art (40x23 tiles is one screen; bigger rooms scroll). Rooms are placed in level tiles by `x`/`y`; walking off one room's edge into another moves the camera there.
2. Register it in `levels/index.ts` and `levels/types.ts`, then add a node and a path in `map/worldMap.ts`.
3. Run `npm test`. The level tests check markers, checkpoints, room overlap and connectivity, and that every message, NPC and trigger has its text.

### Music

The soundtrack in `public/music/*.ogg` (instrumental, AI-generated locally with the Solmara music models from text prompts) is streamed. If a file is missing or the browser can't play Ogg, a built-in chiptune synth plays the track from the note patterns in `audio/music.ts`. The single-file build uses the synth too.

## Credits

Code, pixel art, story and synth music: made for this project.
Soundtrack: generated for this project with the Solmara music models.
Font: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) by CodeMan38 (SIL Open Font License).
