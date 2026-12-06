import { context, redis } from '@devvit/web/server';
import {
  CROWD_PRIOR_VOTES,
  crowdQuestionFor,
  previousDateKey,
  seededSplit,
} from '../../shared/crowd';
import { dayName } from '../../shared/names';
import { PITCH_MAX_HZ, PITCH_MIN_HZ } from '../../shared/pitch';
import type {
  CrowdChoice,
  GuessRequest,
  Point,
  PublicTests,
  RunState,
  TestResult,
} from '../../shared/protocol';
import {
  crowdError,
  driftError,
  hueError,
  pitchErrorCents,
  scoreTest,
} from '../../shared/score';
import { dateKeyFor, makeDailyTests } from '../../shared/seed';
import type { DailyTests, TestId } from '../../shared/seed';

// Tests that are live right now, in play order.
export const ACTIVE_TESTS: TestId[] = ['hue', 'pitch', 'drift', 'crowd'];

const TTL_SECONDS = 60 * 60 * 24 * 14;
const BASELINE_PLAYERS = 80;
const SKIPPED = 'skip';

export const todayKey = (): string => dateKeyFor(new Date());

const runKey = (dateKey: string, userId: string): string =>
  `run:${dateKey}:${userId}`;
const histKey = (dateKey: string, test: TestId): string =>
  `hist:${dateKey}:${test}`;
const crowdKey = (dateKey: string): string => `crowd:${dateKey}`;
const streakKey = (userId: string): string => `streak:${userId}`;

const round4 = (value: number): number => Math.round(value * 10_000) / 10_000;

const publicTests = (daily: DailyTests): PublicTests => {
  const { drift } = daily;
  const f = drift.visibleFraction;
  return {
    hue: daily.hue,
    pitch: daily.pitch,
    drift: {
      startX: drift.startX,
      startY: drift.startY,
      vanishX: round4(drift.startX + f * (drift.endX - drift.startX)),
      vanishY: round4(drift.startY + f * (drift.endY - drift.startY)),
      exitX: drift.endX,
    },
    crowd: {
      today: crowdQuestionFor(daily.dateKey),
      yesterday: crowdQuestionFor(previousDateKey(daily.dateKey)),
    },
  };
};

const postUrl = (): string | undefined => {
  const { postId, subredditName } = context;
  if (!postId || !subredditName) return undefined;
  return `https://www.reddit.com/r/${subredditName}/comments/${postId.replace(/^t3_/, '')}/`;
};

const parsePoint = (raw: string): Point | undefined => {
  const [xs, ys] = raw.split(',');
  const x = Number(xs);
  const y = Number(ys);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : undefined;
};

// Real votes on yesterday's question, blended with a seeded baseline so the
// first days still have a sensible answer.
const crowdAnswer = async (
  dateKey: string
): Promise<{ percent: number; sample: number }> => {
  const yesterday = previousDateKey(dateKey);
  const [a, b] = await Promise.all([
    redis.hGet(crowdKey(yesterday), 'a'),
    redis.hGet(crowdKey(yesterday), 'b'),
  ]);
  const votesA = Number(a ?? 0);
  const votesB = Number(b ?? 0);
  const priorA = (CROWD_PRIOR_VOTES * seededSplit(yesterday)) / 100;
  const total = votesA + votesB + CROWD_PRIOR_VOTES;
  return {
    percent: Math.round((100 * (votesA + priorA)) / total),
    sample: votesA + votesB,
  };
};

// Everything is recomputed from the stored guess and the date seed.
// Only the raw guess is stored, so a client can never send a score.
const evaluate = async (
  daily: DailyTests,
  test: TestId,
  raw: string
): Promise<TestResult | undefined> => {
  if (test === 'hue') {
    const guess = Number(raw);
    const error = hueError(daily.hue.hue, guess);
    return {
      test: 'hue',
      guess,
      answer: daily.hue.hue,
      error,
      score: scoreTest('hue', error),
    };
  }
  if (test === 'pitch') {
    const guess = Number(raw);
    const error = pitchErrorCents(daily.pitch.frequency, guess);
    return {
      test: 'pitch',
      guess,
      answer: daily.pitch.frequency,
      error,
      score: scoreTest('pitch', error),
    };
  }
  if (test === 'drift') {
    const guess = parsePoint(raw);
    if (!guess) return undefined;
    const answer = { x: daily.drift.endX, y: daily.drift.endY };
    const error = driftError(answer, guess);
    return {
      test: 'drift',
      guess,
      answer,
      error,
      score: scoreTest('drift', error),
    };
  }
  const guess = Number(raw);
  const { percent, sample } = await crowdAnswer(daily.dateKey);
  const error = crowdError(percent, guess);
  return {
    test: 'crowd',
    guess,
    answer: percent,
    error,
    score: scoreTest('crowd', error),
    sample,
  };
};

// Validates a guess and turns it into the string that gets stored.
const rawFor = (guess: GuessRequest): string | undefined => {
  if (guess.test === 'drift') {
    const { x, y } = guess;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
    if (x < 0 || x > 1 || y < 0 || y > 1) return undefined;
    return `${x.toFixed(4)},${y.toFixed(4)}`;
  }
  const { test, value } = guess;
  if (!Number.isFinite(value)) return undefined;
  if (test === 'hue') {
    return value >= 0 && value < 360 ? String(value) : undefined;
  }
  if (test === 'pitch') {
    const inRange = value >= PITCH_MIN_HZ - 1 && value <= PITCH_MAX_HZ + 1;
    return inRange ? String(value) : undefined;
  }
  return Number.isInteger(value) && value >= 0 && value <= 100
    ? String(value)
    : undefined;
};

type Run = { results: TestResult[]; skipped: TestId[] };

const loadRun = async (daily: DailyTests, userId: string): Promise<Run> => {
  const key = runKey(daily.dateKey, userId);
  const run: Run = { results: [], skipped: [] };
  for (const test of ACTIVE_TESTS) {
    const raw = await redis.hGet(key, `guess:${test}`);
    if (raw === undefined) continue;
    if (raw === SKIPPED) {
      run.skipped.push(test);
      continue;
    }
    const result = await evaluate(daily, test, raw);
    if (result) run.results.push(result);
  }
  return run;
};

const isComplete = (run: Run): boolean =>
  run.results.length + run.skipped.length === ACTIVE_TESTS.length;

const readVote = async (key: string): Promise<CrowdChoice | undefined> => {
  const vote = await redis.hGet(key, 'vote:crowd');
  return vote === 'a' || vote === 'b' ? vote : undefined;
};

// A fresh day has no players, so the first guess adds a synthetic baseline
// curve. Without it the first percentile would always read 50.
const ensureBaseline = async (dateKey: string, test: TestId): Promise<void> => {
  const key = histKey(dateKey, test);
  const first = await redis.hSetNX(key, 'baseline', '1');
  if (!first) return;
  const weights = Array.from({ length: 101 }, (_, s) =>
    Math.exp(-((s - 55) ** 2) / (2 * 20 * 20))
  );
  const sum = weights.reduce((a, b) => a + b, 0);
  await Promise.all(
    weights.map((weight, s) => {
      const count = Math.round((BASELINE_PLAYERS * weight) / sum);
      return count > 0 ? redis.hIncrBy(key, String(s), count) : Promise.resolve(0);
    })
  );
  await redis.expire(key, TTL_SECONDS);
};

const percentileFor = async (
  dateKey: string,
  test: TestId,
  score: number
): Promise<number> => {
  const fields = await redis.hGetAll(histKey(dateKey, test));
  let below = 0;
  let equal = 0;
  let total = 0;
  for (const [field, value] of Object.entries(fields)) {
    const bucket = Number(field);
    const count = Number(value);
    if (!Number.isInteger(bucket) || !Number.isFinite(count)) continue;
    total += count;
    if (bucket < score) below += count;
    else if (bucket === score) equal += count;
  }
  if (total === 0) return 50;
  return Math.round((100 * (below + equal / 2)) / total);
};

const readStreak = async (userId: string, dateKey: string): Promise<number> => {
  const key = streakKey(userId);
  const [count, last] = await Promise.all([
    redis.hGet(key, 'count'),
    redis.hGet(key, 'last'),
  ]);
  if (last === dateKey || last === previousDateKey(dateKey)) {
    return Number(count ?? 0);
  }
  return 0;
};

const bumpStreak = async (userId: string, dateKey: string): Promise<void> => {
  const key = streakKey(userId);
  const [count, last] = await Promise.all([
    redis.hGet(key, 'count'),
    redis.hGet(key, 'last'),
  ]);
  if (last === dateKey) return; // already counted today (a reset and replay)
  const next = last === previousDateKey(dateKey) ? Number(count ?? 0) + 1 : 1;
  await redis.hSet(key, { count: String(next), last: dateKey });
};

// 'done' guards the streak, so a double submit cannot count twice.
// A run of only skips does not earn a streak day.
const finishIfDone = async (daily: DailyTests, userId: string): Promise<void> => {
  const run = await loadRun(daily, userId);
  if (!isComplete(run)) return;
  const first = await redis.hSetNX(runKey(daily.dateKey, userId), 'done', '1');
  if (first && run.results.length > 0) {
    await bumpStreak(userId, daily.dateKey);
  }
};

export const getState = async (
  userId: string,
  username: string
): Promise<RunState> => {
  const dateKey = todayKey();
  const daily = makeDailyTests(dateKey);
  const run = await loadRun(daily, userId);
  const finished = isComplete(run);

  const percentiles: RunState['percentiles'] = {};
  if (finished) {
    for (const result of run.results) {
      percentiles[result.test] = await percentileFor(
        dateKey,
        result.test,
        result.score
      );
    }
  }

  return {
    type: 'state',
    dateKey,
    dayNumber: daily.dayNumber,
    dayName: dayName(dateKey),
    username,
    activeTests: ACTIVE_TESTS,
    tests: publicTests(daily),
    results: run.results,
    skipped: run.skipped,
    crowdVote: await readVote(runKey(dateKey, userId)),
    postUrl: postUrl(),
    streak: await readStreak(userId, dateKey),
    finished,
    percentiles,
  };
};

export type SubmitOutcome =
  | { ok: true; result: TestResult }
  | { ok: false; message: string };

export type SkipOutcome = { ok: true } | { ok: false; message: string };

export const submitGuess = async (
  userId: string,
  guess: GuessRequest
): Promise<SubmitOutcome> => {
  const { test } = guess;
  if (!ACTIVE_TESTS.includes(test)) {
    return { ok: false, message: 'That test is not live yet.' };
  }
  const raw = rawFor(guess);
  if (raw === undefined) return { ok: false, message: 'Invalid guess.' };

  const dateKey = todayKey();
  const daily = makeDailyTests(dateKey);
  const key = runKey(dateKey, userId);

  // One guess per test per day. hSetNX makes the check and the write one step.
  const created = await redis.hSetNX(key, `guess:${test}`, raw);
  if (!created) {
    return { ok: false, message: 'You already played this test today.' };
  }
  await redis.expire(key, TTL_SECONDS);

  const result = await evaluate(daily, test, raw);
  if (!result) return { ok: false, message: 'Invalid guess.' };

  await ensureBaseline(dateKey, test);
  await redis.hIncrBy(histKey(dateKey, test), String(result.score), 1);
  await finishIfDone(daily, userId);

  return { ok: true, result };
};

export const skipTest = async (
  userId: string,
  test: TestId
): Promise<SkipOutcome> => {
  if (!ACTIVE_TESTS.includes(test)) {
    return { ok: false, message: 'That test is not live yet.' };
  }
  const dateKey = todayKey();
  const daily = makeDailyTests(dateKey);
  const key = runKey(dateKey, userId);

  const created = await redis.hSetNX(key, `guess:${test}`, SKIPPED);
  if (!created) {
    return { ok: false, message: 'You already played this test today.' };
  }
  await redis.expire(key, TTL_SECONDS);
  await finishIfDone(daily, userId);
  return { ok: true };
};

// Today's vote feeds tomorrow's answer. One vote per player per day.
export const castCrowdVote = async (
  userId: string,
  choice: CrowdChoice
): Promise<void> => {
  const dateKey = todayKey();
  const key = runKey(dateKey, userId);
  const first = await redis.hSetNX(key, 'vote:crowd', choice);
  if (!first) return;
  await redis.hIncrBy(crowdKey(dateKey), choice, 1);
  await redis.expire(key, TTL_SECONDS);
  await redis.expire(crowdKey(dateKey), TTL_SECONDS);
};

// Testing only: clears today's run for one player and takes their scores and
// vote back out of the totals. Wired to a moderator menu item.
// Remove before launch.
export const resetRun = async (userId: string): Promise<void> => {
  const dateKey = todayKey();
  const daily = makeDailyTests(dateKey);
  const key = runKey(dateKey, userId);
  for (const test of ACTIVE_TESTS) {
    const raw = await redis.hGet(key, `guess:${test}`);
    if (raw === undefined || raw === SKIPPED) continue;
    const result = await evaluate(daily, test, raw);
    if (result) {
      await redis.hIncrBy(histKey(dateKey, test), String(result.score), -1);
    }
  }
  const vote = await readVote(key);
  if (vote) await redis.hIncrBy(crowdKey(dateKey), vote, -1);
  await redis.del(key);
};