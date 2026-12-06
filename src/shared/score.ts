// Shared by client and server. The server recomputes every score from the
// raw guess. Never trust a score sent by the client.

import type { TestId } from './seed';

// The error at which a test scores 0. Tune after playtesting.
export const MAX_ERROR: Record<TestId, number> = {
  hue: 45, // degrees of hue
  pitch: 300, // cents (100 cents = 1 semitone)
  drift: 0.5, // distance, as a share of the play area
  crowd: 50, // percentage points
};

export const toScore = (error: number, maxError: number): number =>
  Math.round(100 * Math.max(0, 1 - error / maxError));

// Shortest distance around the color wheel, 0-180.
export const hueError = (target: number, guess: number): number => {
  const diff = Math.abs(target - guess) % 360;
  return diff > 180 ? 360 - diff : diff;
};

export const pitchErrorCents = (target: number, guess: number): number =>
  Math.abs(1200 * Math.log2(guess / target));

export const driftError = (
  target: { x: number; y: number },
  guess: { x: number; y: number }
): number => Math.hypot(target.x - guess.x, target.y - guess.y);

export const crowdError = (actualPercent: number, guessPercent: number): number =>
  Math.abs(actualPercent - guessPercent);

export const scoreTest = (test: TestId, error: number): number =>
  toScore(error, MAX_ERROR[test]);