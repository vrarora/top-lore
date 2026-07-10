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
- [ ] Research: lore bible, era palettes, track previews, design refs
- [ ] Core: ticker, virtual scroll, camera rig, postfx chain
- [ ] Acts 0-6 environments
- [ ] Overlay UI + plaques + nav + cursor + preloader
- [ ] Audio engine + per-act tracks
- [ ] Mobile pass, perf pass, polish pass, frame-by-frame audit
