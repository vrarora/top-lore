import './styles/base.css';
import './styles/ui.css';
import './styles/preloader.css';
import { Ticker } from './core/Ticker';
import { VirtualScroll } from './core/VirtualScroll';
import { Haptics } from './core/Haptics';
import { detectQuality } from './core/Quality';
import { Experience } from './world/Experience';
import { loadWorldFonts } from './world/lib/textPlane';
import { buildTitles } from './world/Titles';
import { AudioEngine } from './audio/AudioEngine';
import { Preloader } from './ui/Preloader';
import { Overlay } from './ui/Overlay';
import { Hud } from './ui/Hud';
import { Nav } from './ui/Nav';
import { Cursor } from './ui/Cursor';
import { SCORE, trackAt, scoreIndexAt } from './data/score';
import { vessel } from './world/acts/vessel';
import { blurryface } from './world/acts/blurryface';
import { dema } from './world/acts/dema';
import { trench } from './world/acts/trench';
import { sai } from './world/acts/sai';
import { clancy } from './world/acts/clancy';
import { breach } from './world/acts/breach';

async function boot(): Promise<void> {
  const preloader = new Preloader();

  preloader.setProgress(0.15, 'LOADING TYPE…');
  await loadWorldFonts();

  preloader.setProgress(0.35, 'BUILDING DEMA…');
  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const quality = detectQuality();
  const experience = new Experience(canvas, quality);
  experience.buildActs({ vessel, blurryface, dema, trench, sai, clancy, breach });
  buildTitles(experience.scene, experience.rig);

  preloader.setProgress(0.7, 'COMPILING SHADERS…');
  await experience.precompile();

  const audio = new AudioEngine();
  // long enough that every song in the score gets a real listen at walking pace
  const scroll = new VirtualScroll(document.body, 36000);
  const haptics = new Haptics(quality.isTouch);

  const hud = new Hud((muted) => {
    haptics.cue('turn');
    audio.setMuted(muted);
  }, false);
  const nav = new Nav((p) => {
    scroll.jumpTo(p);
    hud.dismissHint();
  });
  const overlay = new Overlay(document.getElementById('overlay')!, () => {
    // TRY AGAIN closes the cycle with the same touch that opened the file
    haptics.cue('enter');
    scroll.jumpTo(0);
  });
  const cursor = new Cursor();

  // one warm-up frame behind the preloader so the first visible frame is real
  experience.update(0, 1 / 60, 0, 0);

  // deep link: #p=0.42 starts the walk at that progress (after the gate).
  // #p=0.42&auto additionally skips the gate — dev builds only, for audits.
  const hashParams = new URLSearchParams(location.hash.slice(1));
  const deepLink = Number.parseFloat(hashParams.get('p') ?? '');
  const autoEnter = import.meta.env.DEV && hashParams.has('auto');

  // #hdebug: tiny on-device readout of the haptic driver and every play
  // attempt (works in production — for testing on a real phone)
  if (hashParams.has('hdebug')) {
    const dbg = document.createElement('div');
    dbg.style.cssText =
      'position:fixed;left:10px;bottom:64px;z-index:99;font:11px/1.5 monospace;' +
      'color:#9f9;background:rgba(0,0,0,0.65);padding:6px 9px;border-radius:4px;' +
      'pointer-events:none;white-space:pre;';
    dbg.textContent = `haptics: ${haptics.driver}`;
    document.body.appendChild(dbg);
    haptics.debugEl = dbg;
  }

  const { muted } = autoEnter
    ? { muted: true }
    : await preloader.ready(() => {
        audio.unlock(); // synchronous, inside the click gesture (iOS requirement)
        haptics.prime(); // the file opens under your thumb; arms Android vibration
      });
  audio.setMuted(muted);
  if (muted) document.getElementById('audio-toggle')!.setAttribute('aria-pressed', 'true');
  audio.prefetch(SCORE.slice(0, 3).map((c) => c.track));

  preloader.hide();
  hud.reveal();
  scroll.enabled = true;
  if (Number.isFinite(deepLink)) {
    scroll.jumpTo(deepLink);
    if (autoEnter) {
      scroll.snapTo(deepLink); // audits want the exact frame, not the glide
      experience.rig.resetGaze();
    }
  }

  let hintDismissed = false;
  let lastCueIdx = -1;
  let lastW = 0;
  let lastH = 0;

  const ticker = new Ticker();
  ticker.add((dt, t) => {
    // reconcile the canvas with the real viewport — resize events can land
    // before the listener exists (async boot) or be swallowed by embeds
    if (innerWidth !== lastW || innerHeight !== lastH) {
      lastW = innerWidth;
      lastH = innerHeight;
      experience.resize();
    }
    scroll.update(dt);
    const p = scroll.progress;
    experience.update(p, dt, t, scroll.velocity);

    const actIndex = experience.atmosphere.actIndex;
    overlay.update(p);
    nav.update(actIndex);
    cursor.update(dt);
    haptics.update(p);

    // the score: crossfade to the beat's track, keep the neighbours decoded
    const trackKey = trackAt(p);
    audio.setTrack(trackKey);
    hud.update(trackKey);
    const cueIdx = scoreIndexAt(p);
    if (cueIdx !== lastCueIdx) {
      lastCueIdx = cueIdx;
      audio.prefetch(
        [cueIdx, cueIdx + 1, cueIdx - 1]
          .filter((i) => i >= 0 && i < SCORE.length)
          .map((i) => SCORE[i].track),
      );
    }

    if (!hintDismissed && p > 0.004) {
      hintDismissed = true;
      hud.dismissHint();
    }
  });
  ticker.start();

  addEventListener('resize', () => experience.resize());
  addEventListener('hashchange', () => {
    const hp = new URLSearchParams(location.hash.slice(1));
    const p = Number.parseFloat(hp.get('p') ?? '');
    if (!Number.isFinite(p)) return;
    if (import.meta.env.DEV) {
      scroll.snapTo(p);
      experience.rig.resetGaze();
    } else {
      scroll.jumpTo(p);
    }
  });

  // @ts-expect-error debug handle
  window.__eiu = { experience, scroll, ticker, audio, haptics };
}

void boot();
