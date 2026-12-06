import './index.css';

import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { CrowdChoice, GuessRequest } from '../shared/protocol';
import type { TestId } from '../shared/seed';
import { CrowdTest } from './components/CrowdTest';
import { DriftTest } from './components/DriftTest';
import { HueTest } from './components/HueTest';
import { PitchTest } from './components/PitchTest';
import { ResultCard } from './components/ResultCard';
import { useRun } from './hooks/useRun';
import { sendGuess, sendSkip, sendVote } from './lib/api';
import type { LockOutcome, SkipOutcome } from './lib/api';

export const App = () => {
  const { state, setState, error, reload } = useRun();
  // The test whose reveal is on screen. Set when a guess is sent and cleared
  // when the player taps the button under the reveal.
  const [revealing, setRevealing] = useState<TestId | undefined>();

  if (!state) {
    return (
      <div className="ob-center">
        <p style={{ margin: 0 }}>{error ?? 'Loading today'}</p>
        {error ? (
          <button className="ob-btn ob-btn--ghost" onClick={reload}>
            Try again
          </button>
        ) : null}
      </div>
    );
  }

  const done = new Set<TestId>([
    ...state.results.map((r) => r.test),
    ...state.skipped,
  ]);
  const current = revealing ?? state.activeTests.find((t) => !done.has(t));
  const pending = state.activeTests.filter((t) => !done.has(t)).length;
  const doneLabel = pending > 0 ? 'Next test' : 'See results';
  const position = current ? state.activeTests.indexOf(current) + 1 : 0;
  const finishReveal = () => setRevealing(undefined);

  const submit = async (
    test: TestId,
    request: GuessRequest
  ): Promise<LockOutcome> => {
    setRevealing(test);
    const res = await sendGuess(request);
    if (!res.ok) {
      setRevealing(undefined);
      return { ok: false, message: res.message };
    }
    setState(res.data.state);
    return { ok: true, result: res.data.result };
  };

  const skip =
    (test: TestId) =>
    async (): Promise<SkipOutcome> => {
      const res = await sendSkip({ test });
      if (!res.ok) return { ok: false, message: res.message };
      setState(res.data.state);
      return { ok: true };
    };

  const vote = async (choice: CrowdChoice): Promise<SkipOutcome> => {
    const res = await sendVote({ choice });
    if (!res.ok) return { ok: false, message: res.message };
    setState(res.data.state);
    return { ok: true };
  };

  return (
    <main className="ob-shell">
      <header className="ob-head">
        <span className="ob-brand">offbyyy #{state.dayNumber}</span>
        {current ? (
          <span className="ob-streak">
            Test {position} of {state.activeTests.length}
          </span>
        ) : null}
      </header>
      {current === 'hue' ? (
        <HueTest
          key="hue"
          params={state.tests.hue}
          doneLabel={doneLabel}
          onLock={(value) => submit('hue', { test: 'hue', value })}
          onSkip={skip('hue')}
          onDone={finishReveal}
        />
      ) : null}
      {current === 'pitch' ? (
        <PitchTest
          key="pitch"
          params={state.tests.pitch}
          doneLabel={doneLabel}
          onLock={(value) => submit('pitch', { test: 'pitch', value })}
          onSkip={skip('pitch')}
          onDone={finishReveal}
        />
      ) : null}
      {current === 'drift' ? (
        <DriftTest
          key="drift"
          params={state.tests.drift}
          doneLabel={doneLabel}
          onLock={(point) =>
            submit('drift', { test: 'drift', x: point.x, y: point.y })
          }
          onSkip={skip('drift')}
          onDone={finishReveal}
        />
      ) : null}
      {current === 'crowd' ? (
        <CrowdTest
          key="crowd"
          params={state.tests.crowd}
          vote={state.crowdVote}
          doneLabel={doneLabel}
          onVote={vote}
          onLock={(value) => submit('crowd', { test: 'crowd', value })}
          onSkip={skip('crowd')}
          onDone={finishReveal}
        />
      ) : null}
      {current === undefined ? <ResultCard state={state} /> : null}
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);