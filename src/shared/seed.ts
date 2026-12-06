// Shared by client and server. Pure functions only, no Devvit imports.
// The server decides the date. The client never calls dateKey().

import { PITCH_MIN_HZ, PITCH_OCTAVES } from './pitch';

export type TestId = 'hue' | 'pitch' | 'drift' | 'crowd';

export const TEST_IDS: readonly TestId[] = ['hue', 'pitch', 'drift', 'crowd'];

// Day #1 of offbyyy. Change before launch.
export const LAUNCH_DATE = '2026-12-07';

export type HueParams = {
  hue: number; // 0-359, the answer
  saturation: number; // fixed for the day, 0-100
  lightness: number; // fixed for the day, 0-100
};

export type PitchParams = {
  frequency: number; // Hz, the answer
};

export type DriftParams = {
  startX: number; // all values 0-1 of the play area
  startY: number;
  endX: number; // the answer
  endY: number;
  visibleFraction: number; // share of the path shown before the mask
};

export type CrowdParams = {
  // Server maps this onto its question list: index % questions.length
  questionIndex: number;
};

export type DailyTests = {
  dateKey: string;
  dayNumber: number;
  hue: HueParams;
  pitch: PitchParams;
  drift: DriftParams;
  crowd: CrowdParams;
};

const hashString = (input: string): number => {
  let h = 1779033703 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
};

const mulberry32 = (seed: number): (() => number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// A repeatable random stream for any label. Each label gets its own stream,
// so adding or changing one never shifts the others.
export const seededRandom = (dateKey: string, label: string): (() => number) =>
  mulberry32(hashString(`offbyyy-${dateKey}-${label}`));

const rngFor = (dateKey: string, test: TestId): (() => number) =>
  seededRandom(dateKey, test);

const between = (rand: () => number, min: number, max: number): number =>
  min + rand() * (max - min);

const round = (value: number, places: number): number => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

// UTC date as YYYY-MM-DD.
export const dateKeyFor = (now: Date): string => now.toISOString().slice(0, 10);

export const dayNumberFor = (dateKey: string): number => {
  const elapsed = Date.parse(dateKey) - Date.parse(LAUNCH_DATE);
  return Math.max(1, Math.floor(elapsed / 86_400_000) + 1);
};

export const makeDailyTests = (dateKey: string): DailyTests => {
  const hueRand = rngFor(dateKey, 'hue');
  const pitchRand = rngFor(dateKey, 'pitch');
  const driftRand = rngFor(dateKey, 'drift');
  const crowdRand = rngFor(dateKey, 'crowd');

  const hue: HueParams = {
    hue: Math.floor(hueRand() * 360),
    saturation: Math.round(between(hueRand, 55, 85)),
    lightness: Math.round(between(hueRand, 45, 60)),
  };

  // Log-uniform over the Pitch range (see pitch.ts).
  const pitch: PitchParams = {
    frequency: round(PITCH_MIN_HZ * 2 ** (pitchRand() * PITCH_OCTAVES), 1),
  };

  const flip = driftRand() < 0.5;
  const fromX = between(driftRand, 0.1, 0.25);
  const toX = between(driftRand, 0.75, 0.9);
  const drift: DriftParams = {
    startX: round(flip ? toX : fromX, 3),
    startY: round(between(driftRand, 0.2, 0.8), 3),
    endX: round(flip ? fromX : toX, 3),
    endY: round(between(driftRand, 0.2, 0.8), 3),
    visibleFraction: 0.45,
  };

  const crowd: CrowdParams = {
    questionIndex: Math.floor(crowdRand() * 1000),
  };

  return {
    dateKey,
    dayNumber: dayNumberFor(dateKey),
    hue,
    pitch,
    drift,
    crowd,
  };
};