# EAST IS UP — A Twenty One Pilots Lore Journey

A Kid A Mnesia Exhibition-inspired, scroll-driven 3D web experience through the
entire Twenty One Pilots narrative universe: Blurryface → Dema/Trench →
Scaled and Icy → Clancy → Breach.

## Concept

One continuous camera journey (a "walk") through seven acts. Scroll (or touch
drag / arrow keys) moves you along a spline through distinct environments.
Each act has its own palette, atmosphere, shader treatment, typography accent,
and a 30-second song preview (iTunes Search API) that crossfades in as you
enter. Museum-style plaques (HTML overlay, scroll-synced) carry the lore text
and verbatim quotes from the dmaorg letters.

## Acts

0. VESSEL (prologue)     — pale light, lightbulbs, the basement years
1. BLURRYFACE            — black void, red static, the circles ⊍⊔⊍, taped hands
2. DEMA                  — grey concrete city, nine towers, bishop red, vialism
3. TRENCH (the escape)   — yellow tape, torches, vultures, the wall
4. SCALED AND ICY        — saccharine pastel propaganda TV world, Trash
5. CLANCY                — red/yellow, powers awakening, the return voyage
6. BREACH (finale)       — the cycle breaks; resolution + epilogue

## Stack

- Vite + TypeScript, vanilla (no framework) — everything custom
- Three.js for the world, custom GLSL materials, pmndrs postprocessing
- HTML/CSS overlay for plaques + UI (crisp text, accessible)
- Web Audio API crossfading iTunes 30s previews (no keys, legal previews)
- Mobile-first perf: capped DPR, cheap fog/grain, touch virtual scroll

## Source layout

```
src/
  main.ts               bootstrap + preloader handoff
  core/                 Ticker, VirtualScroll, Quality, math utils
  world/                CameraRig (spline), acts/<era>.ts environments, PostFX
  audio/                AudioEngine (crossfade, iOS unlock)
  ui/                   Overlay plaques, Nav, Cursor, Preloader
  data/                 lore.ts (chapters/plaques), tracks.ts (previews)
docs/                   PLAN.md, LORE.md (research), DESIGN.md (visual bible)
```

## Progress log

- [x] git init, deps (three, postprocessing, vite, ts)
- [x] Research: lore bible (docs/LORE.md), era palettes, 33 verified track
      previews, Kid A Mnesia design principles
- [x] Core: ticker, virtual scroll, camera rig + POI gaze, postfx chain
- [x] Acts 01-07 environments (all procedural, no image assets)
- [x] Overlay plaques + in-world era titles + nav + HUD + cursor + preloader
- [x] Audio engine: unlock-on-enter, looping previews, equal-power crossfade
- [x] Mobile pass (61fps @ DPR2), fog room-isolation, production build
- [x] Epilogue TRY AGAIN → full rewind (the cycle)

## Known tuning opportunities

- Trench crest vista could carry more torch glow through the fog
- Tower silhouettes in Dema read subtle; could add sparse lit windows
- Touch fling tuned by feel in emulator; verify on a real device
