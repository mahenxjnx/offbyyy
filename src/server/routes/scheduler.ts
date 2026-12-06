import { Hono } from 'hono';
import { createDailyPost } from '../core/dailyPost';

export const scheduler = new Hono();

// Runs at 00:00 UTC. The cron lives in devvit.json under "scheduler".
scheduler.post('/daily-post', async (c) => {
  try {
    const post = await createDailyPost();
    console.log(`Daily post created: ${post.id}`);
    return c.json({ status: 'ok' });
  } catch (error) {
    console.error('Daily post failed:', error);
    return c.json({ status: 'error' }, 500);
  }
});