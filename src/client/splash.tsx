import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import type { RunState } from '../shared/protocol';
import { fetchState } from './lib/api';
import { TEST_LABEL, spectrum } from './lib/helpers';

const Splash = () => {
  const [state, setState] = useState<RunState | undefined>();

  useEffect(() => {
    void fetchState().then((res) => {
      if (res.ok) setState(res.data);
    });
  }, []);

  const finished = state?.finished === true;
  let lead = 'A little brain game, a lot of ‘WAIT, I WAS SO CLOSE.’';
  if (state && finished) {
    const scores = state.results
      .map((r) => `${TEST_LABEL[r.test]} ${r.score}`)
      .join(', ');
    const streak = state.streak > 0 ? ` ${state.streak} day streak.` : '';
    lead = `Today: ${scores || 'all skipped'}.${streak}`;
  }

  return (
    <div className="ob-splash">
      <div className="ob-chip">
        <div className="ob-field">
          <div className="ob-swatch" style={{ background: spectrum(70, 52) }} />
        </div>
        <div className="ob-strip">
          <span>offbyyy{state ? ` #${state.dayNumber}` : ''}</span>
          <span>{state ? state.dayName : 'Daily'}</span>
        </div>
      </div>
      <p className="ob-lead">{lead}</p>
      <button
        className="ob-btn"
        onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
      >
        {finished ? 'See results' : 'Play'}
      </button>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);