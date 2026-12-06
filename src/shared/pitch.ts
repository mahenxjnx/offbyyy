// Pitch range for the Pitch test: two octaves, A3 to A5.
export const PITCH_MIN_HZ = 220;
export const PITCH_OCTAVES = 2;
export const PITCH_MAX_CENTS = PITCH_OCTAVES * 1200;
export const PITCH_MAX_HZ = PITCH_MIN_HZ * 2 ** PITCH_OCTAVES;

export const centsToHz = (cents: number): number =>
  PITCH_MIN_HZ * 2 ** (cents / 1200);

export const hzToCents = (hz: number): number =>
  1200 * Math.log2(hz / PITCH_MIN_HZ);