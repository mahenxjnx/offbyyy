import { useState } from 'react';
import { isNumberResult } from '../../shared/protocol';
import type { NumberResult } from '../../shared/protocol';
import { PITCH_MAX_CENTS, centsToHz, hzToCents } from '../../shared/pitch';
import type { PitchParams } from '../../shared/seed';
import type { LockOutcome, SkipOutcome } from '../lib/api';
import { playTone, unlockAudio } from '../lib/audio';
import { PitchSlider } from './PitchSlider';
import { ToneChip } from './ToneChip';

type Phase = 'ready' | 'listen' | 'guess' | 'reveal';

const TONE_MS = 1500;
const REPLAY_MS = 900;

const hzText = (hz: number): string => `${Math.round(hz)} Hz`;

type Props = {
  params: PitchParams;
  doneLabel: string;
  onLock: (hz: number) => Promise<LockOutcome>;
  onSkip: () => Promise<SkipOutcome>;
  onDone: () => void;
};

export const PitchTest = ({
  params,
  doneLabel,
  onLock,
  onSkip,
  onDone,
}: Props) => {
  const [phase, setPhase] = useState<Phase>('ready');
  // Random start, independent of the answer.
  const [cents, setCents] = useState(() =>
    Math.floor(Math.random() * (PITCH_MAX_CENTS + 1))
  );
  const [result, setResult] = useState<NumberResult | undefined>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  const start = async () => {
    setMessage(undefined);
    // This tap is the user gesture that lets the browser play sound.
    const unlocked = await unlockAudio();
    if (!unlocked) {
      setMessage('No sound on this device. Turn the volume up, or skip this test.');
      return;
    }
    setPhase('listen');
    await playTone(params.frequency, TONE_MS);
    setPhase('guess');
  };

  const lock = async () => {
    setBusy(true);
    setMessage(undefined);
    const hz = Math.round(centsToHz(cents) * 100) / 100;
    const outcome = await onLock(hz);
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
    const guessCents = Math.round(hzToCents(result.guess));
    const answerCents = Math.round(hzToCents(result.answer));
    return (
      <>
        <ToneChip left="You" right="Answer">
          <div className="ob-pair">
            <div>
              <div className="ob-cap">You</div>
              <div className="ob-readout">{hzText(result.guess)}</div>
            </div>
            <div>
              <div className="ob-cap">Answer</div>
              <div className="ob-readout">{hzText(result.answer)}</div>
            </div>
          </div>
        </ToneChip>
        <div className="ob-controls" aria-live="polite">
          <div className="ob-bigrow">
            <div>
              <div className="ob-cap">Off by</div>
              <div className="ob-big">
                {Math.round(result.error)}
                <span className="ob-unit"> cents</span>
              </div>
            </div>
            <div className="ob-right">
              <div className="ob-cap">Score</div>
              <div className="ob-big">{result.score}</div>
            </div>
          </div>
          <PitchSlider
            cents={guessCents}
            label="Your pitch and the answer"
            markers={[
              { cents: guessCents, kind: 'you' },
              { cents: answerCents, kind: 'answer' },
            ]}
          />
          <div className="ob-pair">
            <button
              className="ob-btn ob-btn--ghost ob-btn--small"
              onClick={() => void playTone(result.guess, REPLAY_MS)}
            >
              Hear yours
            </button>
            <button
              className="ob-btn ob-btn--ghost ob-btn--small"
              onClick={() => void playTone(result.answer, REPLAY_MS)}
            >
              Hear answer
            </button>
          </div>
          <button className="ob-btn" onClick={onDone}>
            {doneLabel}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      {phase === 'ready' ? (
        <ToneChip left="Pitch" right="Plays once">
          Listen once. Then match the pitch.
        </ToneChip>
      ) : null}
      {phase === 'listen' ? (
        <ToneChip left="Pitch" right="Listen">
          <div className="ob-pulse" aria-hidden="true" />
          Listening
        </ToneChip>
      ) : null}
      {phase === 'guess' ? (
        <ToneChip left="Your tone" right="Hold to hear">
          <div className="ob-readout">{hzText(centsToHz(cents))}</div>
          <div className="ob-cap">Hold the slider to hear it</div>
        </ToneChip>
      ) : null}

      <div className="ob-controls">
        {message ? (
          <p className="ob-note" role="alert">
            {message}
          </p>
        ) : null}
        {phase === 'ready' ? (
          <>
            <button className="ob-btn" onClick={start}>
              Play tone
            </button>
            <button
              className="ob-btn ob-btn--ghost ob-btn--small"
              onClick={skip}
              disabled={busy}
            >
              Skip this test
            </button>
          </>
        ) : null}
        {phase === 'listen' ? (
          <button className="ob-btn" disabled>
            Listen closely
          </button>
        ) : null}
        {phase === 'guess' ? (
          <>
            <PitchSlider cents={cents} onChange={setCents} label="Pitch" />
            <button className="ob-btn" onClick={lock} disabled={busy}>
              {busy ? 'Saving' : 'Lock in'}
            </button>
          </>
        ) : null}
      </div>
    </>
  );
};