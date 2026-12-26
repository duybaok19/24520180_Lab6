import { z } from 'zod';

export const MatchSchema = z.object({
  playedAt: z.iso.datetime(),
  result: z.enum(['W', 'D', 'L']),
});

export type Match = z.infer<typeof MatchSchema>;

/** Sắp xếp theo thời gian tăng dần, ổn định với trận cùng thời điểm, không sửa mảng gốc. */
function chronological(matches: readonly Match[]): Match[] {
  return [...matches].sort((a, b) => Date.parse(a.playedAt) - Date.parse(b.playedAt));
}

export function currentLosingStreak(matches: readonly Match[]): number {
  let streak = 0;
  for (const match of chronological(matches).reverse()) {
    if (match.result !== 'L') break;
    streak += 1;
  }
  return streak;
}

export function longestLosingStreak(matches: readonly Match[]): number {
  let longest = 0;
  let run = 0;
  for (const match of chronological(matches)) {
    run = match.result === 'L' ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}
