import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { Point, PointResult, PublicTests } from '../../shared/protocol';
import type { LockOutcome, SkipOutcome } from '../lib/api';

type Phase = 'ready' | 'watch' | 'guess' | 'reveal';

const VISIBLE_MS = 1100;
const REVEAL_MS = 900;
const DOT_R = 0.028;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

// 0 to 1 over `durationMs` while `running` is true.
const useProgress = (running: boolean, durationMs: number): number => {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      setProgress(t);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, durationMs]);
  return progress;
};

type Props = {
  params: PublicTests['drift'];
  doneLabel: string;
  onLock: (point: Point) => Promise<LockOutcome>;
  onSkip: () => Promise<SkipOutcome>;
  onDone: () => void;
};

export const DriftTest = ({
  params,
  doneLabel,
  onLock,
  onSkip,
  onDone,
}: Props) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [phase, setPhase] = useState<Phase>('ready');
  const [guess, setGuess] = useState<Point | undefined>();
  const [result, setResult] = useState<PointResult | undefined>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | undefined>();

  const watch = useProgress(phase === 'watch', VISIBLE_MS);
  const reveal = useProgress(phase === 'reveal', REVEAL_MS);

  useEffect(() => {
    if (phase === 'watch' && watch >= 1) setPhase('guess');
  }, [phase, watch]);

  const { startX, startY, vanishX, vanishY, exitX } = params;
  const maskX = Math.min(vanishX, exitX);
  const maskW = Math.abs(exitX - vanishX);

  // The drawing is a centered square inside the svg box.
  const toPoint = (e: PointerEvent<SVGSVGElement>): Point | undefined => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const rect = svg.getBoundingClientRect();
    const side = Math.min(rect.width, rect.height);
    if (side === 0) return undefined;
    return {
      x: clamp01((e.clientX - rect.left - (rect.width - side) / 2) / side),
      y: clamp01((e.clientY - rect.top - (rect.height - side) / 2) / side),
    };
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (phase !== 'guess') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = toPoint(e);
    if (point) setGuess(point);
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (phase !== 'guess' || !e.currentTarget.hasPointerCapture(e.pointerId)) {
      return;
    }
    const point = toPoint(e);
    if (point) setGuess(point);
  };

  const lock = async () => {
    if (!guess) return;
    setBusy(true);
    setMessage(undefined);
    const outcome = await onLock(guess);
    setBusy(false);
    if (!outcome.ok) {
      setMessage(outcome.message);
      return;
    }
    const r = outcome.result;
    if (r.test === 'drift') {
      setResult(r);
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

  const dot =
    phase === 'watch'
      ? { x: lerp(startX, vanishX, watch), y: lerp(startY, vanishY, watch) }
      : phase === 'reveal' && result
        ? {
            x: lerp(vanishX, result.answer.x, reveal),
            y: lerp(vanishY, result.answer.y, reveal),
          }
        : undefined;

  const strip: Record<Phase, [string, string]> = {
    ready: ['Drift', 'Watch, then tap'],
    watch: ['Drift', 'Follow the dot'],
    guess: ['Drift', guess ? 'Adjust or lock in' : 'Tap the dashed edge'],
    reveal: ['Your tap', 'Where it came out'],
  };
  const [left, right] = strip[phase];

  return (
    <>
      <div className="ob-chip">
        <div className="ob-field ob-field--arena">
          <svg
            ref={svgRef}
            className="ob-arena"
            viewBox="0 0 1 1"
            role="img"
            aria-label="Play area. After the dot hides, tap where it comes out."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
          >
            <defs>
              <pattern
                id="ob-hatch"
                width="0.03"
                height="0.03"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="0.03" height="0.03" className="ob-a-mask" />
                <line x1="0" y1="0" x2="0" y2="0.03" className="ob-a-hatch" />
              </pattern>
            </defs>
            <rect x="0" y="0" width="1" height="1" className="ob-a-frame" />
            <rect
              x={maskX}
              y="0"
              width={maskW}
              height="1"
              fill="url(#ob-hatch)"
              style={{
                opacity: phase === 'reveal' ? 1 - 0.65 * reveal : 1,
              }}
            />
            <line x1={vanishX} y1="0" x2={vanishX} y2="1" className="ob-a-edge" />
            <line x1={exitX} y1="0" x2={exitX} y2="1" className="ob-a-exit" />

            {phase === 'reveal' && result ? (
              <>
                <line
                  x1={startX}
                  y1={startY}
                  x2={result.answer.x}
                  y2={result.answer.y}
                  className="ob-a-path"
                />
                <line
                  x1={result.guess.x}
                  y1={result.guess.y}
                  x2={result.answer.x}
                  y2={result.answer.y}
                  className="ob-a-miss"
                />
                <circle
                  cx={result.answer.x}
                  cy={result.answer.y}
                  r={DOT_R}
                  className="ob-a-dot"
                  style={{ opacity: reveal }}
                />
              </>
            ) : null}

            {guess && (phase === 'guess' || phase === 'reveal') ? (
              <g>
                <circle cx={guess.x} cy={guess.y} r={0.03} className="ob-a-guess" />
                <line
                  x1={guess.x - 0.045}
                  y1={guess.y}
                  x2={guess.x + 0.045}
                  y2={guess.y}
                  className="ob-a-guess"
                />
                <line
                  x1={guess.x}
                  y1={guess.y - 0.045}
                  x2={guess.x}
                  y2={guess.y + 0.045}
                  className="ob-a-guess"
                />
              </g>
            ) : null}

            {dot ? (
              <circle cx={dot.x} cy={dot.y} r={DOT_R} className="ob-a-dot" />
            ) : null}
          </svg>
          {phase === 'ready' ? (
            <div className="ob-hint">
              Follow the dot. When it hides, tap where it comes out.
            </div>
          ) : null}
        </div>
        <div className="ob-strip">
          <span>{left}</span>
          <span>{right}</span>
        </div>
      </div>

      <div className="ob-controls" aria-live="polite">
        {message ? (
          <p className="ob-note" role="alert">
            {message}
          </p>
        ) : null}
        {phase === 'ready' ? (
          <>
            <button className="ob-btn" onClick={() => setPhase('watch')}>
              Release the dot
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
        {phase === 'watch' ? (
          <button className="ob-btn" disabled>
            Watch the dot
          </button>
        ) : null}
        {phase === 'guess' ? (
          <button className="ob-btn" onClick={lock} disabled={!guess || busy}>
            {busy ? 'Saving' : 'Lock in'}
          </button>
        ) : null}
        {phase === 'reveal' && result ? (
          <>
            <div className="ob-bigrow">
              <div>
                <div className="ob-cap">Off by</div>
                <div className="ob-big">
                  {Math.round(result.error * 100)}
                  <span className="ob-unit">% of the field</span>
                </div>
              </div>
              <div className="ob-right">
                <div className="ob-cap">Score</div>
                <div className="ob-big">{result.score}</div>
              </div>
            </div>
            <button className="ob-btn" onClick={onDone}>
              {doneLabel}
            </button>
          </>
        ) : null}
      </div>
    </>
  );
};