import { FocusSession } from '../types/domain';

const LEVEL_TITLES = ['Novice', 'Focused', 'Consistent', 'Deep Worker', 'Flow Master', 'Flow Sage', 'Cadence Legend'];

function xpForLevel(level: number): number {
  let total = 0;
  for (let number = 1; number < level; number += 1) {
    total += Math.round(100 * Math.pow(number, 1.25));
  }
  return total;
}

export function getFocusLevel(sessions: FocusSession[]) {
  const xp = sessions
    .filter((session) => session.type === 'focus' && session.completed)
    .reduce((sum, session) => sum + session.durationMinutes + 5, 0);
  let level = 1;
  while (xpForLevel(level + 1) <= xp && level < 99) level += 1;
  const xpIntoLevel = xp - xpForLevel(level);
  const xpForNextLevel = Math.max(1, xpForLevel(level + 1) - xpForLevel(level));
  return {
    level,
    title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    xp,
    xpIntoLevel,
    xpForNextLevel,
    progress: Math.min(1, xpIntoLevel / xpForNextLevel),
  };
}
