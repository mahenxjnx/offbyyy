import { dateKeyFor, makeDailyTests, seededRandom } from './seed';

export type CrowdQuestion = { a: string; b: string };

const FALLBACK: CrowdQuestion = { a: 'Tea', b: 'Coffee' };

export const CROWD_QUESTIONS: readonly CrowdQuestion[] = [
  FALLBACK,
  { a: 'Mountains', b: 'Beach' },
  { a: 'Sunrise', b: 'Sunset' },
  { a: 'Sweet', b: 'Savory' },
  { a: 'Rain', b: 'Snow' },
  { a: 'Books', b: 'Movies' },
  { a: 'Window seat', b: 'Aisle seat' },
  { a: 'Early bird', b: 'Night owl' },
  { a: 'Pen', b: 'Pencil' },
  { a: 'Stairs', b: 'Elevator' },
  { a: 'Summer', b: 'Winter' },
  { a: 'Cook at home', b: 'Eat out' },
  { a: 'City', b: 'Countryside' },
  { a: 'Podcasts', b: 'Music' },
  { a: 'Crunchy', b: 'Smooth' },
  { a: 'Text', b: 'Call' },
  { a: 'Plan it all', b: 'Wing it' },
  { a: 'Hot shower', b: 'Cold shower' },
  { a: 'Spicy', b: 'Mild' },
  { a: 'Paper map', b: 'Phone map' },
  { a: 'Quiet', b: 'Background noise' },
  { a: 'Read the manual', b: 'Figure it out' },
  { a: 'Pineapple on pizza', b: 'Plain pizza' },
  { a: 'Cereal first', b: 'Milk first' },
  { a: 'Leave early', b: 'Stay late' },
  { a: 'Dark mode', b: 'Light mode' },
  { a: 'Cats', b: 'Dogs' },
  { a: 'Train', b: 'Plane' },
  { a: 'Fiction', b: 'Nonfiction' },
  { a: 'Soup', b: 'Salad' },
  { a: 'Handwritten', b: 'Typed' },
  { a: 'Sunny', b: 'Cloudy' },
];

const DAY_MS = 86_400_000;

export const previousDateKey = (dateKey: string): string =>
  dateKeyFor(new Date(Date.parse(dateKey) - DAY_MS));

const rawIndex = (dateKey: string): number =>
  makeDailyTests(dateKey).crowd.questionIndex % CROWD_QUESTIONS.length;

// A day's question is its raw pick, moved to the next question if it would
// repeat the day before. The day before is resolved the same way, a few days
// deep, which makes a repeat vanishingly unlikely.
const RESOLVE_DEPTH = 6;

const resolveIndex = (dateKey: string, depth: number): number => {
  const raw = rawIndex(dateKey);
  if (depth === 0) return raw;
  return raw === resolveIndex(previousDateKey(dateKey), depth - 1)
    ? (raw + 1) % CROWD_QUESTIONS.length
    : raw;
};

// The question players vote on during `dateKey`.
export const crowdQuestionFor = (dateKey: string): CrowdQuestion =>
  CROWD_QUESTIONS[resolveIndex(dateKey, RESOLVE_DEPTH)] ?? FALLBACK;

// A baseline share for option A (25 to 75). Blended into each day's real
// votes so the first days have a sensible answer before many players exist.
export const seededSplit = (dateKey: string): number => {
  const rand = seededRandom(dateKey, 'crowd-prior');
  return Math.round(25 + rand() * 50);
};

// How many pretend votes the baseline is worth.
export const CROWD_PRIOR_VOTES = 20;