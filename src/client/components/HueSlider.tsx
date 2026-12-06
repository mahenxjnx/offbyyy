import { useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { spectrum } from '../lib/helpers';

type Marker = { value: number; kind: 'you' | 'answer' };

type Props = {
  value: number; // 0-359
  saturation: number;
  lightness: number;
  label: string;
  // Leave out for the read-only version shown in the reveal.
  onChange?: (value: number) => void;
  markers?: Marker[];
};

const MAX = 359;
const pct = (value: number): string => `${(value / 360) * 100}%`;

// The shortest path between two hues, as 1 or 2 bars on a flat track.
const gapSegments = (a: number, b: number): Array<[number, number]> => {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  return high - low <= 180
    ? [[low, high]]
    : [
        [high, 360],
        [0, low],
      ];
};

export const HueSlider = ({
  value,
  saturation,
  lightness,
  label,
  onChange,
  markers,
}: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const interactive = onChange !== undefined;

  const setFromPointer = (clientX: number) => {
    const el = ref.current;
    if (!el || !onChange) return;
    const rect = el.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onChange(Math.min(MAX, Math.round(fraction * 360)));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setFromPointer(e.clientX);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    setFromPointer(e.clientX);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!onChange) return;
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowDown: -1,
      ArrowRight: 1,
      ArrowUp: 1,
      PageDown: -10,
      PageUp: 10,
    };
    const step = steps[e.key];
    if (step !== undefined) {
      e.preventDefault();
      onChange(Math.min(MAX, Math.max(0, value + step)));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(MAX);
    }
  };

  const you = markers?.find((m) => m.kind === 'you');
  const answer = markers?.find((m) => m.kind === 'answer');

  return (
    <div
      ref={ref}
      className="ob-slider"
      role="slider"
      tabIndex={interactive ? 0 : -1}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={MAX}
      aria-valuenow={value}
      aria-valuetext={`${value} degrees`}
      aria-disabled={!interactive}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
    >
      <div
        className="ob-track"
        style={{ background: spectrum(saturation, lightness) }}
      />
      <div className="ob-ticks" />
      {you && answer
        ? gapSegments(you.value, answer.value).map(([from, to]) => (
            <div
              key={from}
              className="ob-gap"
              style={{ left: pct(from), width: `${((to - from) / 360) * 100}%` }}
            />
          ))
        : null}
      {interactive ? (
        <div className="ob-thumb" style={{ left: pct(value) }} />
      ) : null}
      {markers?.map((m) => (
        <div
          key={m.kind}
          className={`ob-mark ob-mark--${m.kind}`}
          style={{ left: pct(m.value) }}
        />
      ))}
    </div>
  );
};