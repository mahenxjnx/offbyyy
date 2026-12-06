import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { PITCH_MAX_CENTS, centsToHz } from '../../shared/pitch';
import { playTone, startVoice } from '../lib/audio';
import type { Voice } from '../lib/audio';

type Marker = { cents: number; kind: 'you' | 'answer' };

type Props = {
  cents: number; // 0 to PITCH_MAX_CENTS above the lowest pitch
  label: string;
  // Leave out for the read-only version shown in the reveal.
  onChange?: (cents: number) => void;
  markers?: Marker[];
};

const pct = (cents: number): string => `${(cents / PITCH_MAX_CENTS) * 100}%`;
const clamp = (cents: number): number =>
  Math.min(PITCH_MAX_CENTS, Math.max(0, Math.round(cents)));

export const PitchSlider = ({ cents, label, onChange, markers }: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const voice = useRef<Voice | undefined>(undefined);
  const interactive = onChange !== undefined;

  // Never leave a tone running if the screen goes away mid-drag.
  useEffect(() => () => voice.current?.stop(), []);

  const centsFromPointer = (clientX: number): number | undefined => {
    const el = ref.current;
    if (!el) return undefined;
    const rect = el.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return clamp(fraction * PITCH_MAX_CENTS);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!onChange) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const next = centsFromPointer(e.clientX);
    if (next === undefined) return;
    onChange(next);
    voice.current?.stop();
    voice.current = startVoice(centsToHz(next));
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!onChange || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const next = centsFromPointer(e.clientX);
    if (next === undefined) return;
    onChange(next);
    voice.current?.setFrequency(centsToHz(next));
  };

  const release = () => {
    voice.current?.stop();
    voice.current = undefined;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!onChange) return;
    const steps: Record<string, number> = {
      ArrowLeft: -10,
      ArrowDown: -10,
      ArrowRight: 10,
      ArrowUp: 10,
      PageDown: -100,
      PageUp: 100,
    };
    let next: number | undefined;
    const step = steps[e.key];
    if (step !== undefined) next = clamp(cents + step);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = PITCH_MAX_CENTS;
    if (next === undefined) return;
    e.preventDefault();
    onChange(next);
    void playTone(centsToHz(next), 300);
  };

  return (
    <div
      ref={ref}
      className="ob-slider"
      role="slider"
      tabIndex={interactive ? 0 : -1}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={PITCH_MAX_CENTS}
      aria-valuenow={cents}
      aria-valuetext={`${Math.round(centsToHz(cents))} hertz`}
      aria-disabled={!interactive}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onKeyDown={onKeyDown}
    >
      <div className="ob-track ob-track--tone" />
      <div className="ob-ticks ob-ticks--tone" />
      {interactive ? <div className="ob-thumb" style={{ left: pct(cents) }} /> : null}
      {markers?.map((m) => (
        <div
          key={m.kind}
          className={`ob-mark ob-mark--${m.kind}`}
          style={{ left: pct(m.cents) }}
        />
      ))}
    </div>
  );
};