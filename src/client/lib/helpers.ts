import type { TestId } from '../../shared/seed';

export const TEST_LABEL: Record<TestId, string> = {
  hue: 'Hue',
  pitch: 'Pitch',
  drift: 'Drift',
  crowd: 'Crowd',
};

export const hsl = (h: number, s: number, l: number): string =>
  `hsl(${h} ${s}% ${l}%)`;

// Every hue at the day's saturation and lightness, left to right.
export const spectrum = (s: number, l: number): string => {
  const stops = Array.from(
    { length: 13 },
    (_, i) => `${hsl(i * 30, s, l)} ${((i / 12) * 100).toFixed(2)}%`
  );
  return `linear-gradient(to right, ${stops.join(', ')})`;
};

export const msToNextUtcMidnight = (now: Date): number =>
  Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) -
  now.getTime();

export const formatCountdown = (ms: number): string => {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};