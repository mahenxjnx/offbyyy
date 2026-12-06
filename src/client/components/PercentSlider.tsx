import { useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';

type Marker = { value: number; kind: 'you' | 'answer' };

type Props = {
  value: number; // 0-100
  label: string;
  // Leave out for the read-only version shown in the reveal.
  onChange?: (value: number) => void;
  markers?: Marker[];
};

const clamp = (value: number): number =>
  Math.min(100, Math.max(0, Math.round(value)));

export const PercentSlider = ({ value, label, onChange, markers }: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const interactive = onChange !== undefined;

  const setFromPointer = (clientX: number) => {
    const el = ref.current;
    if (!el || !onChange) return;
    const rect = el.getBoundingClientRect();
    onChange(clamp(((clientX - rect.left) / rect.width) * 100));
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
      onChange(clamp(value + step));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(100);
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
      aria-valuemax={100}
      aria-valuenow={value}
      aria-valuetext={`${value} percent`}
      aria-disabled={!interactive}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
    >
      <div className="ob-track ob-track--tone" />
      {interactive ? (
        <div className="ob-fill" style={{ width: `${value}%` }} />
      ) : null}
      <div className="ob-ticks ob-ticks--tenths" />
      {you && answer ? (
        <div
          className="ob-gap"
          style={{
            left: `${Math.min(you.value, answer.value)}%`,
            width: `${Math.abs(you.value - answer.value)}%`,
          }}
        />
      ) : null}
      {interactive ? <div className="ob-thumb" style={{ left: `${value}%` }} /> : null}
      {markers?.map((m) => (
        <div
          key={m.kind}
          className={`ob-mark ob-mark--${m.kind}`}
          style={{ left: `${m.value}%` }}
        />
      ))}
    </div>
  );
};