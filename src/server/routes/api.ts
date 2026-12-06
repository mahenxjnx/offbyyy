import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type {
  CrowdChoice,
  ErrorResponse,
  GuessRequest,
  GuessResponse,
  RunState,
  SkipRequest,
  SkipResponse,
  VoteRequest,
  VoteResponse,
} from '../../shared/protocol';
import { TEST_IDS } from '../../shared/seed';
import type { TestId } from '../../shared/seed';
import {
  castCrowdVote,
  getState,
  skipTest,
  submitGuess,
} from '../core/run';

export const api = new Hono();

const isTestId = (value: unknown): value is TestId =>
  TEST_IDS.some((id) => id === value);

const isChoice = (value: unknown): value is CrowdChoice =>
  value === 'a' || value === 'b';

const parseGuess = (body: unknown): GuessRequest | undefined => {
  if (typeof body !== 'object' || body === null) return undefined;
  const test = 'test' in body ? body.test : undefined;
  if (test === 'drift') {
    const x = 'x' in body ? body.x : undefined;
    const y = 'y' in body ? body.y : undefined;
    if (typeof x !== 'number' || typeof y !== 'number') return undefined;
    return { test: 'drift', x, y };
  }
  if (test === 'hue' || test === 'pitch' || test === 'crowd') {
    const value = 'value' in body ? body.value : undefined;
    if (typeof value !== 'number') return undefined;
    return { test, value };
  }
  return undefined;
};

const parseSkip = (body: unknown): SkipRequest | undefined => {
  if (typeof body !== 'object' || body === null) return undefined;
  const test = 'test' in body ? body.test : undefined;
  return isTestId(test) ? { test } : undefined;
};

const parseVote = (body: unknown): VoteRequest | undefined => {
  if (typeof body !== 'object' || body === null) return undefined;
  const choice = 'choice' in body ? body.choice : undefined;
  return isChoice(choice) ? { choice } : undefined;
};

const currentUsername = async (): Promise<string> =>
  (await reddit.getCurrentUsername()) ?? 'anonymous';

const fail = (message: string) => ({ status: 'error' as const, message });

const readBody = async (request: Request): Promise<unknown> => {
  try {
    const body: unknown = await request.json();
    return body;
  } catch {
    return undefined;
  }
};

api.get('/state', async (c) => {
  const { userId } = context;
  if (!userId) return c.json<ErrorResponse>(fail('Log in to play.'), 401);
  try {
    const state = await getState(userId, await currentUsername());
    return c.json<RunState>(state);
  } catch (error) {
    console.error('API state error:', error);
    return c.json<ErrorResponse>(fail('Could not load today.'), 500);
  }
});

api.post('/guess', async (c) => {
  const { userId } = context;
  if (!userId) return c.json<ErrorResponse>(fail('Log in to play.'), 401);

  const guess = parseGuess(await readBody(c.req.raw));
  if (!guess) return c.json<ErrorResponse>(fail('Invalid request.'), 400);

  try {
    const outcome = await submitGuess(userId, guess);
    if (!outcome.ok) return c.json<ErrorResponse>(fail(outcome.message), 409);
    const state = await getState(userId, await currentUsername());
    return c.json<GuessResponse>({
      type: 'guess',
      result: outcome.result,
      state,
    });
  } catch (error) {
    console.error('API guess error:', error);
    return c.json<ErrorResponse>(fail('Could not save your guess.'), 500);
  }
});

api.post('/skip', async (c) => {
  const { userId } = context;
  if (!userId) return c.json<ErrorResponse>(fail('Log in to play.'), 401);

  const skip = parseSkip(await readBody(c.req.raw));
  if (!skip) return c.json<ErrorResponse>(fail('Invalid request.'), 400);

  try {
    const outcome = await skipTest(userId, skip.test);
    if (!outcome.ok) return c.json<ErrorResponse>(fail(outcome.message), 409);
    const state = await getState(userId, await currentUsername());
    return c.json<SkipResponse>({ type: 'skip', state });
  } catch (error) {
    console.error('API skip error:', error);
    return c.json<ErrorResponse>(fail('Could not skip this test.'), 500);
  }
});

api.post('/vote', async (c) => {
  const { userId } = context;
  if (!userId) return c.json<ErrorResponse>(fail('Log in to play.'), 401);

  const vote = parseVote(await readBody(c.req.raw));
  if (!vote) return c.json<ErrorResponse>(fail('Invalid request.'), 400);

  try {
    await castCrowdVote(userId, vote.choice);
    const state = await getState(userId, await currentUsername());
    return c.json<VoteResponse>({ type: 'vote', state });
  } catch (error) {
    console.error('API vote error:', error);
    return c.json<ErrorResponse>(fail('Could not save your vote.'), 500);
  }
});