# Tumbleforge — a physics sandbox game

![Bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)
![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/aldisahreva28-tech/best-physics-sandbox-game-20261129-0300/rank.svg)
![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/aldisahreva28-tech/best-physics-sandbox-game-20261129-0300/reward.svg)

An entry for the make.fun bounty [Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

**Tumbleforge** is an original 2D physics sandbox that runs entirely offline in a desktop browser. Build structures and vehicles from wooden planks, steel beams, stone blocks, rubber balls, wheels, crates, ropes and powder kegs — then watch them stand, roll, topple, or explode. The physics engine (gravity, rigid-body collisions, joints/ropes, stacking, explosions) is written from scratch in plain JavaScript; no library, no network.

## How to play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts
# then open http://localhost:8080
```

### Build tools (toolbar at the top, or keys 1–8)

| Tool | Key | What it does |
| --- | --- | --- |
| Wood Plank | `1` | Light beam — click to place, `R` rotates, drag to aim |
| Steel Beam | `2` | Heavy and strong — great for bridges |
| Stone Block | `3` | Heavy anchor block |
| Rubber Ball | `4` | Bouncy — drop it and watch it go |
| Wheel | `5` | Rolls! Build a cart around it |
| Crate | `6` | Light box — good cargo |
| Rope | `7` | Drag from one part to another to tie them together |
| Powder Keg | `8` | Click to place, click again to light the fuse |
| Grab / Drag | `G` | Drag parts around — fling them |
| Demolish | `X` | Click a part to remove it |

### Keys

- `Space` — pause / resume
- `R` / `Q` — rotate the placement angle
- `V` — flip gravity upside-down
- `W` — wind gust
- `C` — clear the yard
- `Z` — undo the last placement
- `M` — mute / unmute sound
- `H` — help panel

## Challenges

Three built-in challenges with a visible result and +500 points each — pick one from the buttons under the canvas, or press `B`, `K`, `L`:

1. **Bridge the Gap** — span the gap in the ground, then press `T` to roll the test ball across.
2. **Tower Takedown** — knock every red-marked block off the stone platform (build a wrecking ball, a ramp, or use powder kegs).
3. **Launch the Crate** — build a launcher (ramp, catapult, keg) and land the crate in the gold target zone.

Or press `F` for **Free Play** — build anything. Your score (build mass + height + stability, plus challenge points) is always visible in the bottom-left panel.

## Feel

Weight and impact read true: dust puffs and screen shake on hard hits, creaks as structures strain, synthesised WebAudio sounds (thuds, pops, booms, a chime when you win) — no sound files. Placement snaps to a grid with a ghost preview, so builds land exactly where you aim.

## Screenshots

The three screenshots in `screenshots/` are real renders of this game's own code, taken in a headless browser from the deterministic scenes `?shot=start`, `?shot=play` and `?shot=end` (see `shots.json`):

1. `1-start.jpg` — a busy built scene in motion: bridge, crate tower, rolling cart.
2. `2-play.jpg` — a tower mid-collapse after a powder keg goes off.
3. `3-end.jpg` — the bridge challenge completed, with the result banner and score.

## Layout

```
main.ts                  hand-in program (Node 22, stdlib only)
vendor/makefun-game.ts   make.fun dossier library, copied from the kit unchanged
serve.ts                 tiny static server for local play (node serve.ts)
game/
  index.html             the page
  src/
    main.js              game loop and wiring
    config.js            world size, palette, materials, tools
    physics.js           rigid-body engine: collisions, impulses, ropes, explosions
    world.js             world state, particles, scoring, bombs
    parts.js             part definitions and material textures
    tools.js             toolbar behaviour: place, rope, grab, erase, undo
    challenges.js        the three challenges and their win checks
    render.js            canvas drawing: sky, ground, bodies, HUD, toolbar
    audio.js             synthesised WebAudio sounds
    input.js             mouse and keyboard wiring
    shots.js             deterministic ?shot= scenes for screenshots
    opening.js           the little yard a fresh game starts with
    random.js            seeded RNG
screenshots/            3 real renders of the game (1280×720)
```

## License

MIT — see [LICENSE](LICENSE).
