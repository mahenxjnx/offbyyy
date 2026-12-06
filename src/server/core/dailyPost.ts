import { context, reddit } from '@devvit/web/server';
import { dayName } from '../../shared/names';
import { dayNumberFor } from '../../shared/seed';
import { todayKey } from './run';

// Creates today's post: "offbyyy #41: Dusk Lantern", plus a pinned comment
// that gives the comments a job. Used by the daily scheduler and the menu.
export const createDailyPost = async () => {
  const { subredditName } = context;
  if (!subredditName) throw new Error('subredditName is required');

  const dateKey = todayKey();
  const title = `offbyyy #${dayNumberFor(dateKey)}: ${dayName(dateKey)}`;
  const post = await reddit.submitCustomPost({ subredditName, title });

  // The post is the product. If pinning fails (no mod rights), keep the post.
  try {
    const comment = await post.addComment({
      text: 'Which test beat you today? Paste your result and tell us.',
    });
    await comment.distinguish(true);
  } catch (error) {
    console.error('Could not add the pinned comment:', error);
  }

  return post;
};