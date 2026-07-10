import './styles/base.css';
import { Ticker } from './core/Ticker';
import { VirtualScroll } from './core/VirtualScroll';
import { detectQuality } from './core/Quality';
import { Experience } from './world/Experience';
import { loadWorldFonts } from './world/lib/textPlane';
import { vessel } from './world/acts/vessel';
import { blurryface } from './world/acts/blurryface';
import { dema } from './world/acts/dema';
import { trench } from './world/acts/trench';
import { sai } from './world/acts/sai';
import { clancy } from './world/acts/clancy';
import { breach } from './world/acts/breach';

async function boot(): Promise<void> {
  await loadWorldFonts();

  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const quality = detectQuality();
  const experience = new Experience(canvas, quality);

  experience.buildActs({ vessel, blurryface, dema, trench, sai, clancy, breach });

  const scroll = new VirtualScroll(document.body, 30000);
  scroll.enabled = true;

  const ticker = new Ticker();
  ticker.add((dt, t) => {
    scroll.update(dt);
    experience.update(scroll.progress, dt, t, scroll.velocity);
  });
  ticker.start();

  addEventListener('resize', () => experience.resize());

  console.log('[east-is-up] world boot ok');
  // @ts-expect-error debug handle
  window.__eiu = { experience, scroll, ticker };
}

void boot();
