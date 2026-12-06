import type { CrowdQuestion } from './crowd';
import type { HueParams, PitchParams, TestId } from './seed';

export type Point = { x: number; y: number };

export type CrowdChoice = 'a' | 'b';

// What the client may see before it guesses.
// Drift shows the dot's path up to the mask and the mask's far edge, which is
// everything the player sees on screen. The exit height stays on the server.
export type PublicTests = {
  hue: HueParams;
  pitch: PitchParams;
  drift: {
    startX: number;
    startY: number;
    vanishX: number; // where the dot enters the mask
    vanishY: number;
    exitX: number; // the mask's far edge, where the dot comes out
  };
  crowd: {
    today: CrowdQuestion; // players vote on this one
    yesterday: CrowdQuestion; // players guess the split of this one
  };
};

// hue: degrees. pitch: guess and answer in Hz, error in cents.
// crowd: guess and answer are the share (0-100) who picked option A,
// error is in points, and sample is how many real votes sit behind the answer.
export type NumberResult = {
  test: 'hue' | 'pitch' | 'crowd';
  guess: number;
  answer: number;
  error: number;
  score: number; // 0-100
  sample?: number;
};

// drift: points in the play area (0-1 on both axes), error is the distance.
export type PointResult = {
  test: 'drift';
  guess: Point;
  answer: Point;
  error: number;
  score: number; // 0-100
};

export type TestResult = NumberResult | PointResult;

export const isNumberResult = (result: TestResult): result is NumberResult =>
  result.test !== 'drift';

export type RunState = {
  type: 'state';
  dateKey: string;
  dayNumber: number;
  dayName: string;
  username: string;
  activeTests: TestId[];
  tests: PublicTests;
  results: TestResult[];
  // Tests the player chose to skip (no sound, color vision, and so on).
  skipped: TestId[];
  crowdVote?: CrowdChoice;
  postUrl?: string;
  streak: number;
  finished: boolean;
  // Share of players you beat (ties count half). Filled once finished.
  percentiles: Partial<Record<TestId, number>>;
};

export type GuessRequest =
  | { test: 'hue' | 'pitch' | 'crowd'; value: number }
  | { test: 'drift'; x: number; y: number };

export type GuessResponse = {
  type: 'guess';
  result: TestResult;
  state: RunState;
};

export type SkipRequest = {
  test: TestId;
};

export type SkipResponse = {
  type: 'skip';
  state: RunState;
};

export type VoteRequest = {
  choice: CrowdChoice;
};

export type VoteResponse = {
  type: 'vote';
  state: RunState;
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};