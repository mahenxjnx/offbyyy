import type { ReactNode } from 'react';

type Props = {
  // CSS backgrounds, one per swatch, left to right.
  swatches: string[];
  left: string;
  right: string;
  // Text laid over the field (the first-time hint).
  hint?: ReactNode;
  // Draws the draining 2 second bar along the bottom of the field.
  timer?: boolean;
};

export const PaintChip = ({ swatches, left, right, hint, timer }: Props) => (
  <div className="ob-chip">
    <div className="ob-field">
      {swatches.map((background, i) => (
        <div key={i} className="ob-swatch" style={{ background }} />
      ))}
      {hint ? <div className="ob-hint">{hint}</div> : null}
      {timer ? <div className="ob-timer" aria-hidden="true" /> : null}
    </div>
    <div className="ob-strip">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  </div>
);