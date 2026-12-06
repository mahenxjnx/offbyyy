import { Hono } from 'hono';
import { context } from '@devvit/web/server';
import { resetRun } from '../core/run';

// Testing only. Remove this file, its mount in index.ts and its menu item
// in devvit.json before launch.
export const dev = new Hono();

dev.post('/reset-run', async (c) => {
  const { userId } = context;
  if (!userId) return c.json({ showToast: 'Log in first.' });
  try {
    await resetRun(userId);
    return c.json({ showToast: 'Today’s run is reset. Reload the post.' });
  } catch (error) {
    console.error('Reset run error:', error);
    return c.json({ showToast: 'Could not reset. Try again.' });
  }
});