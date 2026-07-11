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

  const { muted } = await preloader.ready(() => {
    audio.unlock(); // synchronous, inside the click gesture (iOS requirement)
    haptics.prime(); // the file opens under your thumb; arms Android vibration
  });
  audio.setMuted(muted);
  if (muted) document.getElementById('audio-toggle')!.setAttribute('aria-pressed', 'true');
  audio.prefetch(SCORE.slice(0, 3).map((c) => c.track));

  preloader.hide();
  hud.reveal();
  scroll.enabled = true;

  let hintDismissed = false;
  let lastCueIdx = -1;

  const ticker = new Ticker();
  ticker.add((dt, t) => {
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

  // @ts-expect-error debug handle
  window.__eiu = { experience, scroll, ticker, audio, haptics };
}

void boot();
