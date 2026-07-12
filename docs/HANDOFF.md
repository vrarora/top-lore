# HANDOFF — EAST IS UP (Twenty One Pilots Lore Archive)

You are taking over an in-progress creative web project from another agent.
This document is written so you can pick it up cold, understand it deeply, and
keep the quality bar high. Read it fully before touching code. Then read
`docs/LORE.md` and skim `src/data/acts.ts` + `src/world/Experience.ts` — those
three files hold most of the mental model.

Last updated: 2026-07-12, after the story-score overhaul and the real-device
feedback round (§13). Repo: https://github.com/vrarora/top-lore. **Live in
production on Vercel**; pushes to `main` deploy. The project is also embedded
on the user's portfolio playground as node "Tøp Løre"
(`~/portfolio`, `/labs/east-is-up/` — see §14).

---

## 0. The one-paragraph summary

`EAST IS UP` is a Kid A Mnesia Exhibition–inspired, scroll-driven 3D "walking
museum" through the *entire* Twenty One Pilots lore (Blurryface → Dema →
Trench → Scaled and Icy → Clancy → Breach, 2015–2025). One continuous camera
glides on a spline through seven rooms ("acts"). Each act has its own palette,
fog, lighting, hand-drawn monuments and typography voice, and a **sixteen-song
score** (`src/data/score.ts`) crossfades 30-second previews at story beats —
opening on "Truce" and closing on "Intentions" (Truce backmasked; you hear the
cycle close). Museum plaques (HTML overlay) carry verbatim lore quotes. The
walk ends in **darkness with one lit torch** (the Torchbearer's refusal made
visible) and the epilogue's **TRY AGAIN** rewinds the whole walk. Built
vanilla with Three.js + TypeScript + Vite. **Zero image assets** — every
monument is drawn at boot with jittered canvas strokes. Music is legal iTunes
30s previews.

It is **feature-complete and shippable as-is.** Your job is likely to polish,
extend, or fix — not to build from scratch.

---

## 1. The original brief (what the user actually asked for)

The user (a huge TOP fan) wanted the best thing this agent has ever built. Key
demands, verbatim in spirit:

- Deeply research the *entire* lore first (Reddit, wikis, fandom, dmaorg, video
  transcripts) before building. **This was done** — see `docs/LORE.md` and §7.
- A "Kid A Mnesia Exhibition–type web/mweb" — a walking simulation. Confirmed as
  the direction.
- Include the songs; make it a journey where each lore phase's music plays and
  the design vibe shifts with lore + music. **Done** via `AudioEngine` + per-act
  palettes.
- "Sweat all the tiny details." Custom UI components, fluid/unique/delightful
  transitions. Use any web assets. Modern image-gen models were *offered* but we
  chose procedural canvas art instead (looks more cohesive, zero external
  dependency, no AI-slop gradients — a deliberate anti-slop decision).
- **The anti-slop mandate**: the user explicitly does NOT want it to look like
  "AI slop" — no generic gradients, visual glitches, awkward layouts. Wants
  Apple Design Award / Alan Dye caliber. Every pixel intentional. This is the
  single most important quality lens. When in doubt, restraint + craft.
- Custom everything is on the table (own components, shaders, "a game engine").
- Init git, commit as you go, **do NOT write "Co-authored-by"** in commits. Keep
  organized with docs. Clean, modular, maintainable code.
- Verify interactions/transitions in the simulator (browser preview).
- A "GPT 5.6 Sol model will review it" — so correctness and polish matter.

The user is fine with you interpreting freely and NOT asking many questions.
Proceed autonomously; only stop for genuinely destructive or ambiguous forks.

---

## 2. How to run & verify (do this first)

```bash
cd ~/Experiments/top-lore
npm install          # three, postprocessing (deps); vite, typescript, @types/three (dev)
npm run dev          # Vite dev server, port 5199 (falls back if taken)
npm run build        # production bundle → dist/  (~177 KB gzip JS, builds in <1s)
npx tsc --noEmit     # typecheck — MUST stay clean (strict mode, noUnusedLocals on)
```

### Preview environment quirk (IMPORTANT)
The browser-preview tool reads `.claude/launch.json`. Depending on the session
root it may resolve the repo-local one (`.claude/launch.json`, added 2026-07-11,
`"dev"` on port 5199) or the Experiments-root one
(`~/Experiments/.claude/launch.json`). If preview won't start with a
port-in-use error, a stale `node` dev server is usually still holding 5199:
kill it, or set `"autoPort": true` in the repo-local launch.json (Vite falls
back to a free port on its own). Do not hardcode port 5173 (it's used by
another project, `atmos`).

### Verification workflow (how the previous agent audited every act)
1. `preview_start` the `dev` config (or `{url}` for the running localhost).
2. **Fastest**: open `http://localhost:5199/#p=0.44&auto` — in dev builds
   `&auto` skips the gate and hard-snaps to that progress with the gaze
   reset. Changing the hash later also snaps (dev) / glides (prod).
   Careful: if the tab booted BEFORE the hash landed (same-document
   navigation), the deep link is ignored — refire it by setting
   `location.hash` twice.
3. Or click `.pre-enter` to pass the gate (unlocks audio) and jump via
   ```js
   window.__eiu.scroll.jumpTo(0.44)   // 0..1 global progress; see act ranges below
   ```
4. `preview_screenshot` to eyeball the frame. Iterate. **Audit at a portrait
   aspect too** (e.g. 830×987) — hfov is much narrower and off-path staging
   can leave the frame entirely (§13 round 2).
5. Debug handle also exposes `window.__eiu.experience`, `.ticker`, `.audio`,
   `.haptics` (e.g. `__eiu.haptics.test()` on a phone; `#hdebug` in the URL
   shows a live haptics readout on device).

**Always verify visually after any world/shader/layout change.** The previous
agent screenshotted every act at multiple scroll positions and on mobile
(`resize` to 375×812). Measured 61fps at DPR 2 on emulated mobile.

---

## 3. Architecture & data flow

```
main.ts  (orchestrator)
  └─ Preloader  → shows Dema "violation file" gate; ENTER resolves a promise
                  (the click is the iOS audio-unlock gesture — must stay sync)
  └─ Experience (owns renderer/scene/camera/post; drives everything each frame)
       ├─ CameraRig     spline position + look-ahead gaze + POI magnetism + parallax
       ├─ Atmosphere    samples palette "stops" by progress → fog/bg/lights/CSS accent
       ├─ PostFX        two merged passes: (bloom+CA) then (grain+vignette+glitch+tint)
       ├─ Titles        monumental era wordmarks hung in the fog (per-era typography)
       └─ acts/*        seven room builders, each returns { group, update? }
  └─ AudioEngine  looping previews, equal-power crossfade, procedural wind bed
  └─ Overlay      scroll-synced HTML plaques + epilogue card
  └─ Hud / Nav / Cursor   chrome: wordmark+mute, chapter dots, custom cursor

Per-frame (Ticker → main callback):
  scroll.update(dt)
  experience.update(progress, dt, elapsed, velocity)
     → atmosphere.update → writes fog/bg/lights + CSS vars (--accent/--ink)
     → rig.update       → camera pos + gaze
     → for each act in its active window: act.update(local, dt, elapsed, global)
     → post.update + post.render   (post.glitch is accumulated by acts, reset each frame)
  overlay/hud/nav/cursor.update
  audio.setTrack(trackAt(p))   // the SCORE (data/score.ts) drives music by
                               // story beat; hud credit follows the track
```

### Core primitives (`src/core/`)
- `Ticker` — single RAF loop, delta clamped to 1/20s (tab-switch safety).
- `VirtualScroll` — the ONLY input. Damped virtual scroll (no native page
  scroll). Owns wheel + touch (with fling momentum) + keyboard (arrows/space/
  PageUp-Down/Home/End). Exposes `progress` (smoothed 0..1), `velocity`,
  `jumpTo(p)`. Tune feel via the `lambda` (3.4) and per-input multipliers.
- `Quality` — detects touch / reduced-motion / DPR cap (2) / `heavyPost` flag.
  `heavyPost=false` on weak devices drops bloom + chromatic aberration.
- `math.ts` — `clamp/lerp/damp/smoothstep/window01`. `damp` is framerate-
  independent exponential smoothing; `window01(x,a,b,edge)` is the 0→1→0 bump
  used everywhere for "visible within this progress window."

### The journey spline (`Experience.ts` → `buildPath()`)
~24 hand-placed `Vector3` control points, `CatmullRomCurve3`, arc-length
sampled via `getPointAt`. Total length ~640 units in -Z. The path meanders
(drifts in Vessel, sinks in Blurryface, straightens in Dema, **crests the wall**
then descends into Trench, floats in SAI, drops to the water in Clancy, and
**climbs** at the Breach). If you edit the path, re-verify every act's prop
placement — acts position everything by sampling this path via `ctx.pathAt`.

### Acts (`src/world/acts/`)
Each act is `ActBuilder = (ctx: ActContext) => ActInstance`. `ctx` gives it the
scene, quality, rig (to add POIs), post (to push glitch), its `def`, and
`pathAt(t, out)` to sample the path at *global* progress. Acts build a `THREE.
Group` and optionally an `update(local, dt, elapsed, global)` called only while
the camera is within the act's range padded by ~1 neighbor width. Groups toggle
`.visible` off when out of range (cheap culling).

**Act ranges (global progress, from `src/data/acts.ts`):**
| # | id | title | range | score cues within |
|---|-----|-------|-------|-------------------|
| 01 | vessel | VESSEL | 0.00–0.13 | holding-on-to-you · truce |
| 02 | blurryface | BLURRYFACE | 0.13–0.27 | stressed-out · heavydirtysoul |
| 03 | dema | DEMA | 0.27–0.42 | nico-and-the-niners · morph · bandito |
| 04 | trench | TRENCH | 0.42–0.57 | jumpsuit · leave-the-city |
| 05 | sai | SCALED AND ICY | 0.57–0.70 | good-day · saturday |
| 06 | clancy | CLANCY | 0.70–0.85 | overcompensate · paladin-strait |
| 07 | breach | BREACH | 0.85–1.00 | city-walls · drum-show · intentions |

(The `track` field on `ActDef` is legacy and unused — music is entirely
score-driven; exact cue timings live in `src/data/score.ts`.)

### Shared world toolkit (`src/world/lib/`)
- `sketch.ts` — **the heart of the visual identity.** Deterministic PRNG
  (`rand`, seeded so rebuilds look identical), `roughStroke`/`roughCircle`
  (multi-pass jittered charcoal strokes), `hatchFill`, `grain`, `makeFlat`
  (double-sided fog-respecting unlit plane = the "Kid A Mnesia flat"),
  `makeGlowTexture`. **All monuments are built from these.** No PNGs anywhere.
- `particles.ts` — `Drift`: one-draw-call GPU point system that wraps inside a
  box (dust, embers, ash, petals, confetti, spray, sparks). Additive optional.
- `terrain.ts` — value-noise `fbm2` + `makeTerrain` (displaced plane). Used by
  Trench valley.
- `textPlane.ts` — draws text to canvas → flat plane (in-world titles/labels).
  Supports strike-through, offset drop-shadow, per-glyph jitter (era styling).
  `loadWorldFonts()` must resolve before building titles.
- `shaderFog.ts` — **critical for room isolation.** Custom `ShaderMaterial`s do
  NOT get Three's built-in fog, so each custom shader manually mixes toward
  `uFogColor` (opaque) or fades alpha via `fogVisibility(depth)` (additive/
  transparent). `syncFog(scene, [mats])` copies the scene fog into them each
  frame. If you add a custom shader, wire this in or it will "leak" across rooms.

### Atmosphere (`src/world/Atmosphere.ts`)
Each act contributes two palette "stops" (entry + exit plateau) so mid-act is
stable and boundaries blend across the fog. `update(progress)` lerps bg / fog
near-far / ambient / tint / bloom / grain, and — only on change — writes the
CSS `--accent` and `--ink` custom properties + `data-act` on `<html>`. This is
how the UI recolors per era.

### Lighting gotcha (cost real debugging time — READ THIS)
Three.js r155+ uses **physical light units**. `HemisphereLight`/`Directional
Light` at intensity ~1 render nearly black. `Experience.update` multiplies the
per-act `ambientIntensity` by **2.6** (hemisphere) and **1.9** (key light) to
compensate. Also `ACESFilmicToneMapping` is on. If a room looks too dark after
you change palettes, it's almost always these multipliers or the ambient *color*
(too-dark ambient colors double-darken the albedo). Ambient colors were
deliberately lifted to mid-tones (e.g. Dema `#96a2b2`, not `#3f4650`).

### PostFX (`src/world/PostFX.ts`)
Uses `pmndrs/postprocessing` (merged fullscreen passes, not stock EffectComposer).
**Gotcha that bit us:** a UV-transforming effect (our `GradeEffect`, which does
the glitch line-shift in `mainUv`) is *incompatible* with a convolution effect
(bloom) in the same pass. So bloom+CA live in one `EffectPass`, grade in a
second. `post.glitch` (0..1) is a public field acts push into each frame; it's
reset to 0 at the top of `Experience.update` and accumulated by acts (Blurryface
pushes the most).

---

## 4. Data model (`src/data/`)
- `types.ts` — `ActPalette`, `Plaque`, `ActDef` interfaces.
- `acts.ts` — the seven `ActDef`s: id, num, title, era, range, palette, track,
  (plaques array is unused there — plaques live in lore.ts). **Palettes are
  research-accurate**: measured/canonical hexes per era (Blurryface red
  `#df2a2a`, bandito yellow `#fce300`, SAI pink `#d2417f`, Breach red `#dc2422`).
- `lore.ts` — `PLAQUES` array (the museum captions, in journey order, each with
  a `t` progress anchor, eyebrow/title/body/quote/cite, align). Plus `EPILOGUE`.
  **This is where you edit lore copy.** Verbatim quotes are flagged; keep them
  verbatim. The `align` drives left/right/center placement (desktop; mobile
  centers all).
- `tracks.ts` — `TRACKS` map + `COLLECTIONS` (iTunes collection ids). Each track
  has a `previewUrl` (30s AAC) and `collectionId` for runtime re-resolution if a
  URL ever rots. AudioEngine can re-fetch via `lookup?id=<collectionId>`.

---

## 5. Audio (`src/audio/AudioEngine.ts`)
- `unlock()` MUST be called synchronously inside a user gesture — it lives in
  the `onGesture` callback passed to `Preloader.ready()` (with the haptic
  `prime()`). Creates the `AudioContext`, resumes it, starts a procedural
  brown-noise wind bed so the room is never silent.
- `prefetch(keys)` decodes a lookahead window (main.ts passes current±1 score
  cues on cue change) and **evicts** decoded buffers beyond `BUFFER_BUDGET=5`
  — a decoded 30s preview is ~10 MB of PCM and the score has 16 tracks.
- `setTrack(key)` crossfades to a track (slow equal-power-ish handover, 1.1s
  in / 0.9s out time constants). Retires faded-out tracks after 7s. `load()`
  dedups in-flight fetches via a pending-promise map.
- `LoopingTrack` self-crossfades the 30s preview so the loop seam isn't jarring.
- `setMuted(bool)` ramps master gain. The "enter in silence" link starts muted.
- iOS notes are in the design research; the unlock pattern is already correct.

---

## 6. UI layer (`src/ui/` + `src/styles/`)
- `Preloader` — the Dema "violation file" gate. Per-glyph title reveal, smoothed
  progress bar, ENTER + "enter in silence". `ready()` resolves `{muted}`.
- `Overlay` — builds all plaques as absolutely-positioned HTML, drives their
  opacity/translate by `window01(progress, ...)`. Only writes DOM on change.
  Plaques are suppressed during fast travel (|Δp| > 0.015/frame — nav jumps,
  deep links, the TRY AGAIN rewind) and while the epilogue is visible. The
  epilogue card (shown > 0.988) is title + line + TRY AGAIN only — the credit
  block was removed at the user's request; the lit torch is the sign-off.
- `Hud` — top wordmark + animated EQ-bars mute toggle; bottom-left track credit
  that follows the SCORE (whatever is sounding, not the act); the "SCROLL TO
  WALK" hint that dismisses on first scroll.
- `Nav` — chapter dots (vertical desktop / horizontal-bottom mobile). Click →
  `scroll.jumpTo(act.range[0]+0.012)`.
- `Cursor` — accent dot + lagging ring, grows over `button/a`. Desktop only
  (`pointer: fine`).
- Styles: `base.css` (fonts, reset, root vars), `ui.css` (all chrome + plaques +
  epilogue + cursor + mobile @media <=720px), `preloader.css`.
- **Fonts** (self-hosted, latin woff2 subsets in **`src/fonts/`**, referenced
  RELATIVELY from base.css so Vite rebases them under any `--base` — required
  for the portfolio's `/labs/east-is-up/` embed; absolute `/fonts/` urls in
  CSS are NOT rebased by Vite): Archivo (variable, display), IBM Plex Mono
  (mono/labels), Saira Stencil One (Trench), Special Elite (typewriter
  quotes/Clancy). ~180 KB total. No preload links — the preloader gate awaits
  `document.fonts` before entering.

---

## 7. The lore (so you can extend copy correctly)
Full condensed bible: `docs/LORE.md`. Absolute must-knows:
- Story = allegory for Tyler Joseph's mental health. Dema (walled city, 9
  bishops, religion "Vialism" glorifying self-destruction) = depression.
- Clancy (Tyler's persona) escapes → recaptured → propaganda (SAI) → gains
  psychokinesis ("seizing" via Ned antlers) on Voldsøy → leads the Banditos'
  assault → in the Breach finale MERGES with Nico (the head bishop = Blurryface).
  Rebels become new bishops; the Torchbearer (Josh) refuses the robe and walks
  out to "try again." Cyclical ending — hence the site's TRY-AGAIN rewind.
- **Canon guardrails (don't get these wrong):**
  - "Glorious Gone" is canon; "Glorious Vista" is fan-invented — do NOT use.
  - The Torchbearer's final line is *reported/paraphrased*, not verbatim — the
    plaque phrases it as reported, not quoted. Keep it that way.
  - Nico = Nicolas Bourbaki (named in "Morph"). Nine bishops:
    Nico, Keons, Andre, Lisden, Reisdro, Sacarver, Nills, Vetomo, Listo.
  - Bandito yellow = `#FCE300` (bishops literally can't see yellow).
  - Final track "Intentions" is a backmasked "Truce" — the cycle closes.
- Verbatim dmaorg quotes used as plaques are in `src/data/lore.ts`, cross-checked
  in `docs/LORE.md`. If you add quotes, verify against the wiki transcriptions.

---

## 8. Conventions & guardrails (follow these)
- **Git**: commit as you go, descriptive messages. **NEVER add "Co-authored-by"
  or any Claude/Fable attribution** — the user explicitly forbade it. (Note: the
  base environment normally appends a Co-Authored-By line to commits; you must
  actively omit it for this project.)
- **TypeScript strict**: `noUnusedLocals`/`noUnusedParameters` are ON. Prune
  unused imports or tsc fails. Keep `npx tsc --noEmit` green before committing.
- **No image assets.** If you need a new monument, draw it with the `sketch.ts`
  toolkit (charcoal flats). This is the anti-slop identity — honor it.
- **Every custom shader needs manual fog** (`shaderFog.ts`) or it leaks between
  rooms.
- **Verify visually** after any change that affects the render. Screenshot it.
- **Restraint = luxury.** The whole aesthetic is dark voids + monumental flats +
  film grain + one accent per room. Resist adding busy elements or bright
  gradients. The user will notice slop.
- Mobile matters: test at 375px, keep DPR capped, keep draw calls low
  (InstancedMesh for repeated props, one-draw Drift for particles).

---

## 9. Known tuning opportunities / suggested next steps
From `docs/PLAN.md` plus the previous agent's judgment (nothing here is broken —
these are polish/extension ideas):
1. **Trench crest vista** — the torches could carry more glow through the fog for
   a stronger "wait for the torches" beat as you crest the wall.
2. **Dema towers** — the blind concrete towers read subtle; sparse lit windows or
   stronger silhouette contrast would sell the "sacred municipality" scale.
3. **Touch fling** — tuned by feel in the emulator; verify/adjust on a real phone
   (the `fling` friction + touch multiplier in `VirtualScroll`).
4. Possible additions if the user wants MORE: a subtle "seizing" red-eye glow
   effect on the camera when passing the Clancy/Breach power moments; a first-
   visit vs return distinction; a share/deep-link to a specific act via URL hash;
   captions toggle for accessibility; a real reduced-motion path check.
5. **Audio robustness** — iTunes preview URLs are long-lived but not permanent.
   The runtime re-resolve path (via `collectionId`) exists in `tracks.ts` design
   but AudioEngine currently only uses the hardcoded `previewUrl`. If previews
   404, wire `lookup?id=<collectionId>&entity=song` fallback into
   `AudioEngine.load()`.
6. Consider `renderer.info` draw-call logging in a debug flag before shipping to
   a wide audience.

Do NOT feel obligated to do these. The site is complete. Only act on what the
user asks for next.

---

## 10. Fast orientation checklist for you (the next agent)
1. Read this doc. ✅ (you're here)
2. Read `docs/LORE.md` (10 min) — you need the story to edit copy.
3. `npm install && npm run dev`, open the preview, click ENTER, scroll the whole
   thing once. Feel it.
4. Skim `src/data/acts.ts` (the whole data model on two screens) and
   `src/world/Experience.ts` (the per-frame conductor).
5. Open the act you'll touch (`src/world/acts/<id>.ts`) — they're self-contained.
6. Make your change, `npx tsc --noEmit`, screenshot-verify, commit (no co-author).

Welcome to Trench. East is up.

---

## 11. The anti-slop overhaul (2026-07-11)

After public feedback ("generic gradients, visual glitches, awkward layouts"),
a full frame-by-frame redesign pass was executed. What changed, so you don't
regress it:

- **Glow discipline.** Every point glow is pixel-clamped now. `Drift` takes
  `maxPx`; `GlowPoints` (particles.ts) is the class for static halos (bulbs,
  neon pools, lanterns, torch pools). `makeGlowTexture` has a hot core and a
  fast falloff. Never render an unclamped `sizeAttenuation` glow again.
- **Film grain** (PostFX) is luminance-shaped: it lives in the midtones and
  spares deep shadow, ~2-device-px cells. Per-act `grain` values in acts.ts
  were recalibrated for this curve.
- **Composition rule.** Key monuments are staged AHEAD of the camera near
  their plaque beat, angled 30-40 degrees to the walk, with 5+ units of
  clearance so the camera never walks through a flat. POIs match plaque
  timings.
- **Act containment.** Trench terrain rises after the wall and melts before
  SAI; Clancy's sea has near AND far edge fades (`uNearEdge`/`uFarEdge`);
  vessel pages stop at local 0.92; era titles are re-timed (Trench local
  0.22; Breach's burns above the Dema skyline instead of floating over the
  strait).
- **Dema rebuild**: drawn tower-strip flats, neon-tube gravestone flats in
  rows with ground pools, thin hot-core bishop beams with name labels at the
  base, seamed concrete plaza, drawn parapet deck + lantern line at the crest.
- **Trench**: vertex-colored terrain (floor/slope/crest painterly ramp),
  walking hollow carved along the path, tight torch chain down the descent
  with pole + pool per torch, low horizon haze band.
- **SAI**: Trash has a drawn head (crossed flats) + dorsal fins riding the
  swim wave; the TV bank faces the walk at the propaganda beat; balloons have
  strings; screens brighter. SAI stays haptically numb on purpose.
- **Clancy**: water has distance-dependent swell contrast (calm near, banded
  far), a red reflection lane, city halo that burns through fog (`fog:false`),
  horizon band tucked BEHIND the skyline, Ned + moon rim light, boat lantern.
- **Breach**: eyes are PAIRS on one clamped sprite each (hot-plateau texture,
  close to the walk), drawn canyon strips with red rim lines, merge/coin
  re-staged to their plaque beats, gate is a crossed light-shaft + small
  sprite, debris capped at local 0.86 and fades into the dawn.
- **The dawn**: SUPERSEDED in §13 — the ending is now nightfall (`NIGHT`
  #080506 over 0.972–0.996) with one lit torch, and the epilogue card is
  bone-on-night. Kept here only so you don't "restore" the dawn by accident.
- **Copy**: no em dashes anywhere in displayed content. Datelines and cites
  use middots, year ranges use en dashes, prose was restructured. Verbatim
  lore quotes were untouched (none contained em dashes).
- **Haptics** (`src/core/Haptics.ts`): a journey score for touch devices via
  `navigator.vibrate` with an iOS 17.4+ switch-toggle fallback. Cues: era
  turns, Blurryface heartbeat, car ignition, wall-crest impact, first torch,
  "Hello, Clancy." knock, antler snap, final-seizing rumble, breach release.
  ENTER and TRY AGAIN share the same cue (the cycle closes with the same
  touch). Forward crossings only; 1.5s per-cue cooldown; rewinds re-arm
  silently. Desktop is a no-op.
- **Debug**: `window.__eiu` unchanged. For instant position jumps while
  auditing, set `scroll.target = scroll.current = p` AND
  `experience.rig.gazeInit = false` (otherwise the damped gaze looks
  backward after a teleport). Browser-preview RAF throttles when the pane is
  idle; UI class toggles/transitions can look stale in screenshots when they
  are fine live.

### How the overhaul was verified (repeat this method for future passes)
Every act was audited frame-by-frame: snap the scroll to ~20 positions
covering all seven acts, boundaries, preloader and epilogue; screenshot at
desktop width AND at 390x844 mobile; write the critique BEFORE touching code;
fix; re-screenshot the same positions. Bugs caught this way that pure code
review missed: an undeclared `uFarEdge` uniform silently killing the whole
transparent render pass (one broken ShaderMaterial aborts every transparent
object drawn after it — if a room goes mysteriously black, check the console
for shader compile errors FIRST); Breach's eye sprites rendering at
imperceptible luminance (alpha x blink x fog x vignette x tonemap compound —
verify additive elements against the final graded frame, not in isolation);
and a debris tetrahedron parking in front of the lens at the dawn.

### Commit trail of the overhaul (all on `main`)
- `410a7ca` anti-slop pass 1: glow clamps, grain rework, Dema rebuild,
  Trench terrain/torches, Vessel drum kit, Blurryface staging
- `30a414f` em-dash sweep + haptics score + Clancy/Breach staging fixes
- `ab8e5b7` Breach finale: eyes, canyon strips, debris cap, epilogue hover
- `b74d97f` Trench polish: terrain palette lift, grounded tapes, cleaner haze
- `b1e5a95` docs: §11 handoff section

---

## 12. Shipping status (2026-07-11)

- **GitHub**: full history pushed to https://github.com/vrarora/top-lore
  (`main`, remote `origin`). Keep pushing to `main`; no branch protection
  conventions were established.
- **Vercel**: **the site is LIVE in production on Vercel.** The user deployed
  it manually (no `vercel.json` or CI config exists in the repo — deployment
  is via Vercel's dashboard/CLI connected to the GitHub repo). Implications
  for you, the next agent:
  - Pushes to `main` will trigger production deploys if the user connected
    the repo with default Vercel settings. Treat `main` as production: keep
    `npx tsc --noEmit` green and screenshot-verify before pushing.
  - The build is plain static Vite output (`npm run build` → `dist/`), no
    server code, no env vars. Nothing special to configure.
  - iTunes preview URLs are fetched client-side from Apple's CDN; if audio
    ever dies in production, see §9.5 (collectionId re-resolve fallback).
- **Verification state at ship**: tsc clean, production build clean (~180 KB
  gzip JS), all seven acts + preloader + epilogue screenshot-verified at
  desktop and 390x844 mobile after the overhaul.
- **Known follow-up worth doing on a real phone**: the haptics score
  (`src/core/Haptics.ts`) and touch-fling feel were verified in code and
  emulator only. Android gives full vibration patterns; iOS 17.4+ gives
  single system ticks via the hidden-switch fallback. Ten minutes with a
  physical device would confirm the cue intensities feel right.

---

## 13. The story-score overhaul (2026-07-11, second session)

User feedback drove a second large pass. What changed:

### The score (`src/data/score.ts`) — songs now follow story beats
One track per act is gone. `SCORE` is a list of `{ t, track }` cues in global
progress; `trackAt(p)` picks the sounding track, main.ts drives
`audio.setTrack()` + `hud.update(trackKey)` from it every frame. Sixteen
tracks: the walk opens on "Holding on to You" → "Truce" and closes on
"Intentions" (which IS "Truce" backmasked — you hear the cycle close). New
previews added to `tracks.ts` (all HEAD-verified): Truce, Stressed Out,
Morph, Bandito, Leave the City, Saturday, Paladin Strait, Drum Show,
Intentions. If you move a plaque beat, check whether its score cue in
`score.ts` and haptic cue in `Haptics.ts` should move with it.

**AudioEngine changes**: decoded previews are ~10 MB PCM each, so buffers are
now evicted outside a small window (`BUFFER_BUDGET = 5`); `prefetch(keys)`
warms current±1 cues (main.ts calls it on cue-index change). Crossfades are
slower (1.1 in / 0.9 out time constants) so handovers feel like surfacing,
not cuts. `load()` dedups in-flight fetches via a pending-promise map — the
old code returned null when a prefetch was already in flight, which silently
skipped playback.

### Haptics actually work now (`src/core/Haptics.ts`)
The old patterns were 8–16 ms — below what most Android vibration motors can
articulate, i.e. they read as "no haptics at all" (user confirmed on device).
All segments are now ≥22 ms. `prime()` fires synchronously inside the ENTER
click (Preloader.ready takes an `onGesture` callback — audio unlock and
haptic arming both live there; do NOT move them after the await). iOS still
has no vibrate API: the fallback clicks a `<label>` wrapping a native
`switch` checkbox (system tick, Safari 17.4+, best-effort — Apple keeps
tightening this loophole). Debug on device: `__eiu.haptics.test()` returns
the active driver and plays every pattern.

### The ending is darkness with one torch (was: dawn)
`Experience.update`: NIGHT (#080506) replaces DAWN — the world goes out over
0.972→0.996 while "Intentions" plays. In breach.ts the gate light and summit
columns die with it, and the Torchbearer fades in ahead of the path's end:
a drawn figure walking away, flame sprite + firelight pool, flicker in
update(). The epilogue card is now bone-on-night (ui.css) with lore-voiced
credits ("VIOLATION FORGIVEN · YOU WERE NEVER HERE").

### New staging
- **Breach finale tableau** (local ~0.19, right of the walk): Nico towering
  over a kneeling Clancy; antler halves shear apart driven by progress
  crossing 0.876–0.89 (scrub-safe, rewind restores them); Clancy's eyes
  ignite and a red Drift stream pours into Nico's hood over 0.896–0.942;
  post.glitch flinches at the snap; the eye wall flares (`EYE_FLARE`).
- **Clancy act**: Voldsøy headland cliff (tapers to the waterline — never
  show a flat's canvas edge), three fleet boats with lanterns riding the
  swell, and Nico's hood-and-shoulders looming in the strait fog only around
  the "Hello, Clancy." plaque (0.812–0.852).
- **Trench vulture**: hatching clipped to the body silhouette; perched on a
  drawn dead tree grounded via `heightAt`.
- Journey length 30000 → 36000 px; plaques name the Breach album.

### Environment gotchas discovered this session
- **A 0×0 canvas is not a shader bug.** The embedded preview pane reports
  `innerWidth = 0` while idle/backgrounded, and a resize event during async
  boot lands before the listener exists. Experience.resize() now refuses
  zero sizes and the ticker reconciles canvas-vs-viewport every frame. If
  the world renders black but plaques work, check `#gl`.width first.
- `renderer.info.render.calls` reflects only the LAST internal pass of the
  post chain (always 1 call / 1 tri) — useless for "is anything drawing".
  Do `renderer.render(scene, camera)` manually and read info then.
- Canvas-to-world offset math for children of a flat: canvas (px,py) on a
  size-S flat maps to `((px/N)-0.5)*S, (0.5-(py/N))*S` where N is THAT
  sketch's canvas size (512 vs 1024 — check makeSketch). Getting N wrong put
  the torch flame off the torch; the epilogue frame belongs to the card, so
  the Torchbearer is staged low-right with a weak POI (a strong one would
  drag him back to center).

### Round 2 (real-device feedback) — staging laws learned the hard way
- **Never place a wide flat ACROSS the walk in front of a story panel.** The
  breach canyon strips were 60-unit billboards crossing the path; the merge
  panel rendered THROUGH one's dark 0.97-alpha texture and read as mud. A
  transparent-PNG flat between camera and subject is a veil even where it
  looks "empty dark". Strips are now corridor walls running along the climb
  (rotation.y ±1.22, x ±13..16, wide z extent).
- **Audit at PORTRAIT aspect too.** The user's browser was 830×987; hfov
  there is ~40% narrower than the 16:9 audit frame, and panels staged 5.5+
  units off-path sat entirely out of frame with the POI dragging in only an
  edge. Panels now sit 4.4–5.2 off-path at z −11/−12 with POIs 0.68–0.72.
- **The sketch toolkit's strokes are too thin-bodied for the darkest room.**
  roughStroke passes render at 0.25–0.6 alpha; in Breach the panels needed
  `c.drawImage(sk.canvas, 0, 0)` self-compositing (once for the tableau,
  twice for the merge) + ink `#f0e7dc` + emissive flats + additive red
  washes behind. Audit brightness on the steady frame, not mid-glitch — the
  glitch displacement flashes strokes brighter than they really are.
- **Haptics on-device:** patterns ≥30ms; refused `navigator.vibrate` calls
  are parked and replayed inside the next real touch event (some Android
  browsers only honor vibrate while a finger is down). `#hdebug` in the URL
  shows the driver and every play attempt on the phone itself. iOS Safari
  stays best-effort (no vibrate API; the switch-click hack is at Apple's
  mercy).
- Trench camp tents ground via `heightAt` and live at local 0.84 — past
  ~0.9 the terrain is melting toward SAI and grounded-looking objects float.
- The epilogue card is title + line + TRY AGAIN only; the credit block was
  removed at the user's request (the torch is the sign-off).

---

## 14. The portfolio embed (2026-07-12)

This project is a node on the user's portfolio playground
(`~/portfolio`, Next.js static export, `/playground` constellation page):

- **Node**: `east-is-up` in `~/portfolio/src/content/playground.ts` — display
  title **"Tøp Løre"** (renamed from "East Is Up" at the user's request; the
  slug/id/URLs stay `east-is-up`), index `0921` (september + twenty-one),
  category "Walking museum", home `[0.48, 0.16]`, landscape preview 960×600.
  **Live**: portfolio commits `b8b5ae2` + `d42866f` are pushed to
  `origin/main`, so the node is deployed on the production portfolio.
- **Live build**: `~/portfolio/public/labs/east-is-up/` — built by
  `node scripts/build-labs.mjs east-is-up`, which **clones this repo from
  GitHub** and runs `vite build --base=/labs/east-is-up/`. Push to `main`
  BEFORE rebuilding the lab or the embed lags production. This is why fonts
  moved to `src/fonts` with relative CSS urls (commit `4cb3bf0`).
- **Preview loop**: `~/portfolio/public/playground/east-is-up/preview.mp4` +
  `poster.webp`, recorded by `scripts/record-lab-previews.mjs east-is-up`
  (Playwright drives the real app; poster is the wall-crest vista with the
  EAST IS UP plaque; the loop ends on the darkness + torch epilogue via a
  mid-recording `location.hash` jump — prod hashchange glides).
- The full pipeline + gotchas: `~/portfolio/.claude/skills/add-playground-node/`
  and the portfolio's `handoff.md` (gitignored there, but maintained).
