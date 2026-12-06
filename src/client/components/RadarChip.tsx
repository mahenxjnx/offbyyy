export type RadarEntry = {
  label: string;
  // undefined means the test was skipped; it plots at the center.
  score: number | undefined;
};

type Props = {
  entries: RadarEntry[];
  left: string;
  right: string;
};

const RADIUS = 70;
const LABEL_RADIUS = 82;
const RINGS = [25, 50, 75, 100];

export const RadarChip = ({ entries, left, right }: Props) => {
  const n = entries.length;

  const point = (index: number, radius: number) => {
    const angle = ((-90 + (360 * index) / n) * Math.PI) / 180;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  };

  const polygon = (radiusFor: (index: number) => number): string =>
    entries
      .map((_, i) => {
        const p = point(i, radiusFor(i));
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  const summary = entries
    .map((e) => `${e.label} ${e.score === undefined ? 'skipped' : e.score}`)
    .join(', ');

  return (
    <div className="ob-chip">
      <div className="ob-field ob-field--deep">
        <svg
          className="ob-radar"
          viewBox="-135 -112 270 224"
          role="img"
          aria-label={`Scores: ${summary}`}
        >
          {RINGS.map((ring) => (
            <polygon
              key={ring}
              points={polygon(() => (RADIUS * ring) / 100)}
              className="ob-r-ring"
            />
          ))}
          {entries.map((e, i) => {
            const end = point(i, RADIUS);
            return (
              <line
                key={e.label}
                x1="0"
                y1="0"
                x2={end.x}
                y2={end.y}
                className="ob-r-ring"
              />
            );
          })}
          <polygon
            points={polygon((i) => (RADIUS * (entries[i]?.score ?? 0)) / 100)}
            className="ob-r-shape"
          />
          {entries.map((e, i) => {
            const p = point(i, (RADIUS * (e.score ?? 0)) / 100);
            return (
              <circle key={e.label} cx={p.x} cy={p.y} r="3.5" className="ob-r-dot" />
            );
          })}
          {entries.map((e, i) => {
            const p = point(i, LABEL_RADIUS);
            const anchor = p.x > 6 ? 'start' : p.x < -6 ? 'end' : 'middle';
            const y = p.y < -20 ? p.y - 18 : p.y > 20 ? p.y + 8 : p.y - 2;
            return (
              <text
                key={e.label}
                x={p.x}
                y={y}
                textAnchor={anchor}
                className="ob-r-text"
              >
                <tspan x={p.x}>{e.label}</tspan>
                <tspan x={p.x} dy="1.2em" className="ob-r-score">
                  {e.score === undefined ? 'Skipped' : e.score}
                </tspan>
              </text>
            );
          })}
        </svg>
      </div>
      <div className="ob-strip">
        <span>{left}</span>
        <span>{right}</span>
      </div>
    </div>
  );
};