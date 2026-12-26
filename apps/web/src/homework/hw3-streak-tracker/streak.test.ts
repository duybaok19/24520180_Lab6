import { describe, expect, it } from 'vitest';
import { currentLosingStreak, longestLosingStreak, MatchSchema } from './streak';
import type { Match } from './streak';

function season(...results: ('W' | 'D' | 'L')[]): Match[] {
  return results.map((result, index) => ({
    playedAt: new Date(Date.UTC(2026, 0, 1 + index * 7)).toISOString(),
    result,
  }));
}

describe('currentLosingStreak', () => {
  it('is 0 for an empty season', () => {
    expect(currentLosingStreak([])).toBe(0);
  });

  it('counts consecutive losses ending at the latest match', () => {
    expect(currentLosingStreak(season('W', 'L', 'L', 'L'))).toBe(3);
  });

  it('is 0 when the latest match is a win or a draw', () => {
    expect(currentLosingStreak(season('L', 'L', 'W'))).toBe(0);
    expect(currentLosingStreak(season('L', 'L', 'D'))).toBe(0);
  });

  it('is broken by a draw in the middle', () => {
    expect(currentLosingStreak(season('L', 'L', 'D', 'L', 'L'))).toBe(2);
  });

  it('counts a season made only of losses', () => {
    expect(currentLosingStreak(season('L', 'L', 'L', 'L'))).toBe(4);
  });

  it('does not depend on the order of the input and does not mutate it', () => {
    const ordered = season('W', 'L', 'L');
    const shuffled = [ordered[2]!, ordered[0]!, ordered[1]!];
    const copy = structuredClone(shuffled);
    expect(currentLosingStreak(shuffled)).toBe(2);
    expect(shuffled).toEqual(copy);
  });

  it('keeps input order for two matches played at the same instant', () => {
    const at = '2026-03-01T12:00:00.000Z';
    expect(currentLosingStreak([{ playedAt: at, result: 'W' }, { playedAt: at, result: 'L' }])).toBe(1);
    expect(currentLosingStreak([{ playedAt: at, result: 'L' }, { playedAt: at, result: 'W' }])).toBe(0);
  });
});

describe('longestLosingStreak', () => {
  it('is 0 for an empty season or a season without losses', () => {
    expect(longestLosingStreak([])).toBe(0);
    expect(longestLosingStreak(season('W', 'D', 'W'))).toBe(0);
  });

  it('finds the longest run, not the current one', () => {
    expect(longestLosingStreak(season('L', 'L', 'L', 'W', 'L'))).toBe(3);
  });

  it('finds a run that ends the season', () => {
    expect(longestLosingStreak(season('L', 'W', 'L', 'L'))).toBe(2);
  });

  it('treats a draw as the end of a run', () => {
    expect(longestLosingStreak(season('L', 'L', 'D', 'L', 'L', 'L'))).toBe(3);
  });

  it('sorts by date before counting', () => {
    const ordered = season('L', 'L', 'W', 'L');
    expect(longestLosingStreak([ordered[3]!, ordered[1]!, ordered[2]!, ordered[0]!])).toBe(2);
  });
});

describe('MatchSchema', () => {
  it('accepts a valid match', () => {
    expect(MatchSchema.safeParse({ playedAt: '2026-03-01T12:00:00Z', result: 'L' }).success).toBe(true);
  });

  it.each([
    { playedAt: '2026-03-01', result: 'L' },
    { playedAt: '2026-03-01T12:00:00Z', result: 'X' },
    { playedAt: '2026-03-01T12:00:00Z', result: 'l' },
    { playedAt: 'yesterday', result: 'W' },
    { result: 'W' },
  ])('rejects %j', (value) => {
    expect(MatchSchema.safeParse(value).success).toBe(false);
  });
});
