import { useEffect, useState } from 'react';
import { navigateTo, showToast } from '@devvit/web/client';
import type { RunState, TestResult } from '../../shared/protocol';
import { TEST_LABEL, formatCountdown, msToNextUtcMidnight } from '../lib/helpers';
import { RadarChip } from './RadarChip';

type Props = {
  state: RunState;
};

const detailFor = (result: TestResult): string => {
  switch (result.test) {
    case 'hue':
      return `Off by ${Math.round(result.error)}°`;
    case 'pitch':
      return `Off by ${Math.round(result.error)} cents`;
    case 'drift':
      return `Off by ${Math.round(result.error * 100)}% of the field`;
    case 'crowd':
      return `Off by ${Math.round(result.error)} points`;
  }
};

const shareText = (state: RunState): string => {
  const lines = state.results.map((r) => {
    const p = state.percentiles[r.test];
    const ahead = p === undefined ? '' : `, ahead of ${p}% of players`;
    return `${TEST_LABEL[r.test]} ${r.score} (${detailFor(r).toLowerCase()}${ahead})`;
  });
  return [`offbyyy #${state.dayNumber}: ${state.dayName}`, ...lines].join('\n');
};

export const ResultCard = ({ state }: Props) => {
  const [left, setLeft] = useState(() => msToNextUtcMidnight(new Date()));

  useEffect(() => {
    const id = window.setInterval(
      () => setLeft(msToNextUtcMidnight(new Date())),
      30_000
    );
    return () => window.clearInterval(id);
  }, []);

  // One next step: copy the result, then open the comments to paste it.
  const share = async () => {
    try {
      await navigator.clipboard.writeText(shareText(state));
      showToast('Copied. Paste it in the comments.');
    } catch {
      showToast('Could not copy. Type your result in the comments.');
    }
    if (state.postUrl) navigateTo(state.postUrl);
  };

  const entries = state.activeTests.map((test) => ({
    label: TEST_LABEL[test],
    score: state.results.find((r) => r.test === test)?.score,
  }));

  return (
    <>
      <RadarChip
        entries={entries}
        left={`u/${state.username}`}
        right={state.dayName}
      />
      <div className="ob-rows">
        {state.activeTests.map((test) => {
          const result = state.results.find((r) => r.test === test);
          if (result) {
            const p = state.percentiles[test];
            return (
              <div key={test} className="ob-row ob-row--compact">
                <div>
                  <div className="ob-row-name">{TEST_LABEL[test]}</div>
                  <div className="ob-row-detail">{detailFor(result)}</div>
                </div>
                <div className="ob-right">
                  <div className="ob-row-score">{result.score}</div>
                  {p === undefined ? null : (
                    <div className="ob-row-detail">Ahead of {p}%</div>
                  )}
                </div>
              </div>
            );
          }
          return (
            <div key={test} className="ob-row ob-row--compact">
              <div className="ob-row-name">{TEST_LABEL[test]}</div>
              <div className="ob-row-detail ob-right">Skipped</div>
            </div>
          );
        })}
      </div>
      <div className="ob-controls">
        <button className="ob-btn" onClick={share}>
          Share in the comments
        </button>
        <div className="ob-foot">
          <span>{state.streak > 0 ? `${state.streak} day streak` : ' '}</span>
          <span>Next tests in {formatCountdown(left)}</span>
        </div>
      </div>
    </>
  );
};