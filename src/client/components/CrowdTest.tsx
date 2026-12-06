import { useState } from 'react';
import type {
  CrowdChoice,
  NumberResult,
  PublicTests,
} from '../../shared/protocol';
import { isNumberResult } from '../../shared/protocol';
import type { LockOutcome, SkipOutcome } from '../lib/api';
import { PercentSlider } from './PercentSlider';
import { ToneChip } from './ToneChip';

type Phase = 'vote' | 'guess' | 'reveal';

type Props = {
  params: PublicTests['crowd'];
  // Set when the player already voted today (a reload mid-test).
  vote: CrowdChoice | undefined;
  doneLabel: string;
  onVote: (choice: CrowdChoice) => Promise<SkipOutcome>;
  onLock: (value: number) => Promise<LockOutcome>;
  onSkip: () => Promise<SkipOutcome>;
  onDone: () => void;
};

const sampleNote = (sample: number): string => {
  if (sample === 0) return 'No votes yet, so this is a baseline.';
  const plural = sample === 1 ? 'vote' : 'votes';
  return sample < 20
    ? `Based on ${sample} ${plural} plus a baseline.`
    : `Based on ${sample} ${plural}.`;
};

export const CrowdTest = ({
  params,
  vote,
  doneLabel,
  onVote,
  onLock,
  onSkip,
  onDone,
}: Props) => {
  const [phase, setPhase] = useState<Phase>(vote ? 'guess' : 'vote');
  const [value, setValue] = useState(50);
  const [result, setResult] = useState<NumberResult | undefined>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  const { today, yesterday } = params;

  const choose = async (choice: CrowdChoice) => {
    setBusy(true);
    setMessage(undefined);
    const outcome = await onVote(choice);
    setBusy(false);
    if (outcome.ok) setPhase('guess');
    else setMessage(outcome.message);
  };

  const lock = async () => {
    setBusy(true);
    setMessage(undefined);
    const outcome = await onLock(value);
    setBusy(false);
    if (!outcome.ok) {
      setMessage(outcome.message);
    } else if (isNumberResult(outcome.result)) {
      setResult(outcome.result);
      setPhase('reveal');
    }
  };

  const skip = async () => {
    setBusy(true);
    setMessage(undefined);
    const outcome = await onSkip();
    setBusy(false);
    if (!outcome.ok) setMessage(outcome.message);
  };

  if (phase === 'reveal' && result) {
    return (
      <>
        <ToneChip left="You" right="Actual">
          <div className="ob-pair">
            <div>
              <div className="ob-cap">You said</div>
              <div className="ob-readout">{result.guess}%</div>
            </div>
            <div>
              <div className="ob-cap">Actual</div>
              <div className="ob-readout">{result.answer}%</div>
            </div>
          </div>
          <div className="ob-cap">
            chose {yesterday.a}. {sampleNote(result.sample ?? 0)}
          </div>
        </ToneChip>
        <div className="ob-controls" aria-live="polite">
          <div className="ob-bigrow">
            <div>
              <div className="ob-cap">Off by</div>
              <div className="ob-big">
                {Math.round(result.error)}
                <span className="ob-unit"> points</span>
              </div>
            </div>
            <div className="ob-right">
              <div className="ob-cap">Score</div>
              <div className="ob-big">{result.score}</div>
            </div>
          </div>
          <PercentSlider
            value={result.guess}
            label="Your guess and the actual share"
            markers={[
              { value: result.guess, kind: 'you' },
              { value: result.answer, kind: 'answer' },
            ]}
          />
          <button className="ob-btn" onClick={onDone}>
            {doneLabel}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      {phase === 'vote' ? (
        <ToneChip left="Crowd" right="Your pick">
          <div className="ob-cap">
            Pick one. Tomorrow’s players will guess how many chose each.
          </div>
          <div className="ob-question">
            {today.a} or {today.b}?
          </div>
        </ToneChip>
      ) : (
        <ToneChip left="Crowd" right={`${value}%`}>
          <div className="ob-cap">
            Yesterday’s players picked one. What share chose {yesterday.a}?
          </div>
          <div className="ob-question">
            {yesterday.a} or {yesterday.b}?
          </div>
          <div className="ob-readout">{value}%</div>
        </ToneChip>
      )}

      <div className="ob-controls">
        {message ? (
          <p className="ob-note" role="alert">
            {message}
          </p>
        ) : null}
        {phase === 'vote' ? (
          <>
            <div className="ob-pair">
              <button
                className="ob-btn ob-btn--option"
                onClick={() => choose('a')}
                disabled={busy}
              >
                {today.a}
              </button>
              <button
                className="ob-btn ob-btn--option"
                onClick={() => choose('b')}
                disabled={busy}
              >
                {today.b}
              </button>
            </div>
            <button
              className="ob-btn ob-btn--ghost ob-btn--small"
              onClick={skip}
              disabled={busy}
            >
              Skip this test
            </button>
          </>
        ) : null}
        {phase === 'guess' ? (
          <>
            <PercentSlider
              value={value}
              onChange={setValue}
              label={`Share who chose ${yesterday.a}`}
            />
            <button className="ob-btn" onClick={lock} disabled={busy}>
              {busy ? 'Saving' : 'Lock in'}
            </button>
          </>
        ) : null}
      </div>
    </>
  );
};