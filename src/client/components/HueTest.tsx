import { useEffect, useState } from 'react';
import { isNumberResult } from '../../shared/protocol';
import type { NumberResult } from '../../shared/protocol';
import type { HueParams } from '../../shared/seed';
import type { LockOutcome, SkipOutcome } from '../lib/api';
import { hsl } from '../lib/helpers';
import { HueSlider } from './HueSlider';
import { PaintChip } from './PaintChip';

type Phase = 'ready' | 'show' | 'guess' | 'reveal';

const SHOW_MS = 2000;

type Props = {
  params: HueParams;
  doneLabel: string;
  onLock: (value: number) => Promise<LockOutcome>;
  onSkip: () => Promise<SkipOutcome>;
  onDone: () => void;
};

export const HueTest = ({
  params,
  doneLabel,
  onLock,
  onSkip,
  onDone,
}: Props) => {
  const [phase, setPhase] = useState<Phase>('ready');
  // Random start, independent of the answer.
  const [value, setValue] = useState(() => Math.floor(Math.random() * 360));
  const [result, setResult] = useState<NumberResult | undefined>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  useEffect(() => {
    if (phase !== 'show') return;
    const id = window.setTimeout(() => setPhase('guess'), SHOW_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  const { saturation, lightness } = params;
  const target = hsl(params.hue, saturation, lightness);
  const mine = hsl(value, saturation, lightness);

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
        <PaintChip
          swatches={[hsl(result.guess, saturation, lightness), target]}
          left="You"
          right="Answer"
        />
        <div className="ob-controls" aria-live="polite">
          <div className="ob-bigrow">
            <div>
              <div className="ob-cap">Off by</div>
              <div className="ob-big">{Math.round(result.error)}°</div>
            </div>
            <div className="ob-right">
              <div className="ob-cap">Score</div>
              <div className="ob-big">{result.score}</div>
            </div>
          </div>
          <HueSlider
            value={result.guess}
            saturation={saturation}
            lightness={lightness}
            label="Your hue and the answer"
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
      {phase === 'ready' ? (
        <PaintChip
          swatches={[]}
          left="Hue"
          right="Shows for 2 seconds"
          hint="Remember the color. Then match it."
        />
      ) : null}
      {phase === 'show' ? (
        <PaintChip swatches={[target]} left="Hue" right="Remember it" timer />
      ) : null}
      {phase === 'guess' ? (
        <PaintChip swatches={[mine]} left="Your color" right={`${value}°`} />
      ) : null}

      <div className="ob-controls">
        {message && phase === 'ready' ? (
          <p className="ob-note" role="alert">
            {message}
          </p>
        ) : null}
        {phase === 'ready' ? (
          <>
            <button className="ob-btn" onClick={() => setPhase('show')}>
              Show color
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
        {phase === 'show' ? (
          <button className="ob-btn" disabled>
            Look closely
          </button>
        ) : null}
        {phase === 'guess' ? (
          <>
            <HueSlider
              value={value}
              onChange={setValue}
              saturation={saturation}
              lightness={lightness}
              label="Hue"
            />
            {message ? (
              <p className="ob-note" role="alert">
                {message}
              </p>
            ) : null}
            <button className="ob-btn" onClick={lock} disabled={busy}>
              {busy ? 'Saving' : 'Lock in'}
            </button>
          </>
        ) : null}
      </div>
    </>
  );
};