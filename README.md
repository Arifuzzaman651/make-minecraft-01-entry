# Flipwild

**A voxel sandbox that falls both ways.** Two islands hang over one void: a meadow below, an upside-down wild above. Mine and build on both — press **F** to flip gravity and fall up onto the underside of the sky island, then flip back to drop home. Cut eight crystals from both sides and carry them to the beacon.

[![Make Minecraft bounty](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![Rank](https://make.fun/badge/make-minecraft-01/Arifuzzaman651/make-minecraft-01-entry/rank.svg)](https://make.fun/bounty/make-minecraft-01)
[![Reward](https://make.fun/badge/make-minecraft-01/Arifuzzaman651/make-minecraft-01-entry/reward.svg)](https://make.fun/bounty/make-minecraft-01)

An entry for [make.fun's "Make Minecraft (with a twist!)" bounty](https://make.fun/bounty/make-minecraft-01), built in Freebuff.

## Play

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser.

- **WASD** walk, **Space** jump, **mouse** look
- **F** flip gravity (the screen rolls over with you)
- **Left click** mine a block, **right click** place one
- **1–5** pick a block from the hotbar
- **R** restart the run

## The twist

Gravity is a switch, not a law. Flip it and the wild overhead becomes your floor: you walk its underside, dig up into its stone, and build downward from its ceiling. Its crystals count the same as the meadow's, and the beacon sits back down on the meadow. Three hearts, one void on either side, eight shards to win.

## Layout

- `game/` — the game: `index.html`, its modules under `game/src/`, and one vendored `three.js` build in `game/vendor/`
- `screenshots/` — real renders of the game in a desktop browser
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — a local static server for `game/`
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged
