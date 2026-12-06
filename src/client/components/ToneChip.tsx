import type { ReactNode } from 'react';

type Props = {
  left: string;
  right: string;
  children: ReactNode;
};

// Same paint chip as the Hue test. The field holds text instead of a color,
// because showing the tone as a picture would give the answer away.
export const ToneChip = ({ left, right, children }: Props) => (
  <div className="ob-chip">
    <div className="ob-field">
      <div className="ob-hint">{children}</div>
    </div>
    <div className="ob-strip">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  </div>
);