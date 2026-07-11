import type { ActDef } from './types';

/**
 * The seven rooms of the archive. Palettes follow each era's actual visual
 * identity; plaque copy is filled from the lore bible (docs/LORE.md).
 * Ranges are global journey progress 0..1.
 */
export const ACTS: ActDef[] = [
  {
    id: 'vessel',
    num: '01',
    title: 'VESSEL',
    era: '2009 — 2015',
    range: [0, 0.13],
    palette: {
      bg: '#b6b9bd', fogNear: 6, fogFar: 48,
      ambient: '#fff4e0', ambientIntensity: 1.1,
      accent: '#3b404b', ink: '#1c1f22',
      tint: '#f5f2ec', bloom: 0.55, grain: 0.05,
    },
    track: 'holding-on-to-you',
    plaques: [],
  },
  {
    id: 'blurryface',
    num: '02',
    title: 'BLURRYFACE',
    era: '2015 — 2017',
    range: [0.13, 0.27],
    palette: {
      bg: '#0b0a0c', fogNear: 3, fogFar: 30,
      ambient: '#6a565c', ambientIntensity: 0.8,
      accent: '#df2a2a', ink: '#e8e6e1',
      tint: '#ffdede', bloom: 0.9, grain: 0.09,
    },
    track: 'heavydirtysoul',
    plaques: [],
  },
  {
    id: 'dema',
    num: '03',
    title: 'DEMA',
    era: '2017 — 2018',
    range: [0.27, 0.42],
    palette: {
      bg: '#1b1e24', fogNear: 5, fogFar: 55,
      ambient: '#96a2b2', ambientIntensity: 0.9,
      accent: '#a31621', ink: '#d8dade',
      tint: '#dfe7f2', bloom: 0.6, grain: 0.06,
    },
    track: 'nico-and-the-niners',
    plaques: [],
  },
  {
    id: 'trench',
    num: '04',
    title: 'TRENCH',
    era: '2018 — 2020',
    range: [0.42, 0.57],
    palette: {
      bg: '#1c2415', fogNear: 6, fogFar: 56,
      ambient: '#b7b294', ambientIntensity: 1.0,
      accent: '#fce300', ink: '#efeadb',
      tint: '#fff3cf', bloom: 0.85, grain: 0.06,
    },
    track: 'jumpsuit',
    plaques: [],
  },
  {
    id: 'sai',
    num: '05',
    title: 'SCALED AND ICY',
    era: '2021 — 2023',
    range: [0.57, 0.7],
    palette: {
      bg: '#ecd3d8', fogNear: 8, fogFar: 62,
      ambient: '#fff6ee', ambientIntensity: 1.25,
      accent: '#d2417f', ink: '#232028',
      tint: '#fff8f4', bloom: 1.0, grain: 0.045,
    },
    track: 'good-day',
    plaques: [],
  },
  {
    id: 'clancy',
    num: '06',
    title: 'CLANCY',
    era: '2024 — 2025',
    range: [0.7, 0.85],
    palette: {
      bg: '#190d11', fogNear: 6, fogFar: 58,
      ambient: '#a4767e', ambientIntensity: 0.85,
      accent: '#e3242b', ink: '#eee6e6',
      tint: '#ffe4da', bloom: 0.8, grain: 0.065,
    },
    track: 'overcompensate',
    plaques: [],
  },
  {
    id: 'breach',
    num: '07',
    title: 'BREACH',
    era: '2025 — ',
    range: [0.85, 1],
    palette: {
      bg: '#190f11', fogNear: 5, fogFar: 80,
      ambient: '#94787f', ambientIntensity: 0.9,
      accent: '#dc2422', ink: '#efeeea',
      tint: '#ffece4', bloom: 1.15, grain: 0.07,
    },
    track: 'city-walls',
    plaques: [],
  },
];
