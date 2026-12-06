import { seededRandom } from './seed';

const FIRST = [
  'Dusk', 'Slow', 'Quiet', 'Bright', 'Paper', 'Salt', 'Copper', 'Soft',
  'Late', 'Tidal', 'Amber', 'Mossy', 'Velvet', 'Cold', 'Open', 'Pale',
  'Loud', 'Lucky', 'Small', 'Wild',
];

const SECOND = [
  'Lantern', 'Orbit', 'Needle', 'Meadow', 'Static', 'Harbor', 'Compass',
  'Thread', 'Window', 'Ember', 'Ledger', 'Marble', 'Kettle', 'Ribbon',
  'Anchor', 'Mirror', 'Pebble', 'Canvas', 'Tower', 'Garden',
];

// A two word name for the day, such as "Dusk Lantern". Same name for everyone.
export const dayName = (dateKey: string): string => {
  const rand = seededRandom(dateKey, 'day-name');
  const first = FIRST[Math.floor(rand() * FIRST.length)] ?? 'Quiet';
  const second = SECOND[Math.floor(rand() * SECOND.length)] ?? 'Lantern';
  return `${first} ${second}`;
};