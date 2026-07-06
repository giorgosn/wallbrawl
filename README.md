# WallBrawl

A projection-mapped, local-multiplayer stick-figure brawler for your walls —
inspired by [Stick Fight: The Game] and [this r/video_mapping post](https://www.reddit.com/r/video_mapping/comments/1umoohp/).

Point a projector at any wall, drag collision shapes over your real shelves,
counters, and picture frames, and fight your friend across the furniture.
Zero dependencies: plain HTML5 Canvas + vanilla JS, no build step required.

## Run it

Open `index.html` in a browser. That's it.

To produce a single self-contained HTML file (easy to copy to any machine):

```
node build.js       # → dist/wallbrawl-standalone.html
```

## How to play on a wall

> Fullscreen only works when the game is the top-level page (open `index.html`
> or `dist/wallbrawl-standalone.html` directly). Embedded previews (like a
> claude.ai artifact iframe) block the fullscreen API — use F11 there instead.

1. Connect the projector as a second display, move the browser window onto it, fullscreen (`⤢ Full`).
2. Dim the room. Black pixels project as nothing — only the bright game shows.
3. Press `C` (Calibrate) and drag the four glowing corners until the dashed
   frame covers the wall area you want to play on.
4. In the editor, drag **Box / Circle / Wall** shapes until they cover your
   real ledges and obstacles. Place **P1 / P2** spawn points. Adjust stick
   figure **size** to taste.
5. `▶ Fight`. Turn off **ghost** (or press `G` in-game) so only the fighters,
   crates, and bullets are projected — the real wall is the level.

Arenas autosave to localStorage; **Export/Import** moves them between machines.

## Controls

|            | Player 1        | Player 2        | Gamepad (per player)   |
|------------|-----------------|-----------------|------------------------|
| Move       | A / D           | ← / →           | left stick             |
| Jump       | W or Space      | ↑               | A (double jump: press again in air) |
| Attack     | F               | L or .          | X or RT                |
| Aim down   | S               | ↓               | left stick (full aim)  |

Any gamepad button leaves the title screen; **Start** launches the fight from
the editor — no keyboard needed at the projector.

Punch when unarmed; weapon crates (pistol / uzi / shotgun) drop from above.
Dying drops your weapon (with its remaining ammo) for anyone to grab.
Last stick standing scores; first to 5 wins the wall.

Editor keys: `V` select · `B` box · `O` circle · `W` wall · `X` erase ·
`1`/`2` spawn tools (spawn markers are also draggable with select) ·
arrows nudge selected 1px (`Shift` = 10px) · `Ctrl+Z` undo · `Ctrl+D` duplicate ·
`Del` delete selected · `Q`/`E` rotate ·
`Enter` start match · `Esc` back to editor · `C` calibration · `M` mute.

## Configuring shapes

Selecting a shape opens a properties panel (top right) with exact numbers —
x, y, width, height, angle, radius — so you can match a measured wall layout
precisely, plus a **type** setting:

| Type     | Color | Behavior                                             |
|----------|-------|------------------------------------------------------|
| platform | cyan  | Solid geometry matching your wall; invisible in play (unless ghost is on) |
| deadly   | red   | Spikes — touching it kills. Always projected.        |
| bouncy   | green | Trampoline — reflects whatever lands on it. Always projected. |

Platform shapes are the invisible stand-ins for real objects; deadly and
bouncy shapes are game elements, so they stay visible on the wall.

## Code map

| File               | What it does                                        |
|--------------------|-----------------------------------------------------|
| `src/util.js`      | math helpers + homography (corner-pin) solver       |
| `src/sound.js`     | WebAudio synth (no audio files)                     |
| `src/input.js`     | keyboard + Gamepad API, normalized per player       |
| `src/arena.js`     | arena model, localStorage persistence, JSON import/export |
| `src/physics.js`   | circle vs rotated-box/circle collision + resolution |
| `src/particles.js` | particle bursts                                     |
| `src/player.js`    | movement feel, combat, procedural stick figure      |
| `src/weapons.js`   | weapon table, crates, bullets                       |
| `src/calibrate.js` | 4-corner projection warp (CSS matrix3d)             |
| `src/editor.js`    | arena editor tools + toolbar                        |
| `src/game.js`      | state machine, fixed-step loop, rounds, HUD         |

## Roadmap ideas

- Round modifiers (low gravity, falling snow, rising lava)
- 3–4 players
- Named arena slots
- Throwable weapons, explosives
- Phone-as-remote for editing (WebRTC), like the original post's iPhone app
