import type {
  GuessRequest,
  GuessResponse,
  RunState,
  SkipRequest,
  SkipResponse,
  TestResult,
  VoteRequest,
  VoteResponse,
} from '../../shared/protocol';

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string };

export type LockOutcome =
  | { ok: true; result: TestResult }
  | { ok: false; message: string };

// Used for skips and votes: success carries no data.
export type SkipOutcome = { ok: true } | { ok: false; message: string };

const FALLBACK = 'Something went wrong. Try again.';
const OFFLINE = 'No connection. Try again.';

const readError = async (res: Response): Promise<string> => {
  try {
    const body: unknown = await res.json();
    if (
      typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      typeof body.message === 'string'
    ) {
      return body.message;
    }
  } catch {
    // Not JSON. Use the fallback below.
  }
  return FALLBACK;
};

export const fetchState = async (): Promise<ApiResult<RunState>> => {
  try {
    const res = await fetch('/api/state');
    if (!res.ok) return { ok: false, message: await readError(res) };
    const data: RunState = await res.json();
    return { ok: true, data };
  } catch {
    return { ok: false, message: OFFLINE };
  }
};

const post = async (path: string, body: unknown): Promise<Response> =>
  fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export const sendGuess = async (
  guess: GuessRequest
): Promise<ApiResult<GuessResponse>> => {
  try {
    const res = await post('/api/guess', guess);
    if (!res.ok) return { ok: false, message: await readError(res) };
    const data: GuessResponse = await res.json();
    return { ok: true, data };
  } catch {
    return { ok: false, message: OFFLINE };
  }
};

export const sendSkip = async (
  skip: SkipRequest
): Promise<ApiResult<SkipResponse>> => {
  try {
    const res = await post('/api/skip', skip);
    if (!res.ok) return { ok: false, message: await readError(res) };
    const data: SkipResponse = await res.json();
    return { ok: true, data };
  } catch {
    return { ok: false, message: OFFLINE };
  }
};

export const sendVote = async (
  vote: VoteRequest
): Promise<ApiResult<VoteResponse>> => {
  try {
    const res = await post('/api/vote', vote);
    if (!res.ok) return { ok: false, message: await readError(res) };
    const data: VoteResponse = await res.json();
    return { ok: true, data };
  } catch {
    return { ok: false, message: OFFLINE };
  }
};