# EAST IS UP — The Twenty One Pilots Lore Archive

A Kid A Mnesia Exhibition-inspired walking journey through the complete
Twenty One Pilots narrative — Blurryface → Dema → Trench → Scaled and Icy →
Clancy → Breach (2015–2025). Scroll to walk. Each era is a room: its own
palette, light, typography, hand-drawn monuments, and a 30-second song
preview that crossfades in as you cross the threshold.

Built with Three.js + TypeScript + Vite. No image assets — every monument is
drawn at boot with jittered canvas strokes (the "charcoal flats" approach).
Music via the iTunes Search API's legal 30s previews, crossfaded with equal-
power gains over a procedural wind bed.

## Run

```
npm install
npm run dev      # http://localhost:5199
npm run build    # production bundle in dist/
```

## The journey

| Act | Room | What you walk through |
|-----|------|----------------------|
| 01 VESSEL | silver daylight | hanging lightbulbs, the charcoal piano, drifting song pages |
| 02 BLURRYFACE | black void, red static | the nine-circle cover grid, the smeared figure, the burning car |
| 03 DEMA | grey concrete | nine named bishop light-columns, neon gravestones, the wall |
| 04 TRENCH | olive night | the crest vista, hillside torches, yellow petal rain, the vulture, the camp |
| 05 SCALED AND ICY | pink broadcast | pastel color-bar TVs, balloons, confetti, Trash the Dragon overhead |
| 06 CLANCY | night sea | Paladin Strait, Ned on the rocks, 1,500 red envelopes, Dema on the horizon |
| 07 BREACH | oxblood ascent | watching red eyes, levitating debris, the merge, the logo coin, the light |

The epilogue's TRY AGAIN rewinds the entire walk — the lore ends in a cycle,
so does the site.

## Architecture

```
src/core     Ticker (RAF), VirtualScroll (damped wheel/touch/keys), Quality
src/world    Experience (orchestrator), CameraRig (spline + POI gaze),
             Atmosphere (palette stops → fog/bg/light/CSS), PostFX (grain/
             vignette/glitch/CA/bloom), Titles, acts/* (one room each),
             lib/ (sketch toolkit, particles, terrain, text planes, shader fog)
src/audio    AudioEngine (unlock-on-enter, looping previews, crossfades)
src/ui       Preloader, Overlay (plaques/epilogue), Hud, Nav, Cursor
src/data     acts (ranges/palettes/tracks), lore (plaque copy), tracks, types
docs         PLAN.md (progress log), LORE.md (condensed lore bible)
```

Lore content researched from dmaorg.info transcriptions, the fan wikis,
Reddit lore threads and press coverage; verbatim quotes are flagged in
docs/LORE.md. This is a fan-made, non-commercial tribute. All music remains
property of Twenty One Pilots / Fueled by Ramen; previews are Apple's
standard 30-second iTunes previews.
