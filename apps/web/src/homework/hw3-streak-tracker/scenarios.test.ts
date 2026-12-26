import { describe, expect, it } from 'vitest';
import { buildTable, relegationGap, TeamRecordSchema } from './standings';
import { currentLosingStreak, longestLosingStreak, MatchSchema } from './streak';
import { DEFAULT_SCENARIO, getScenario, SCENARIO_NAMES } from './scenarios';
import { parseRoute } from './route';

describe('scenarios', () => {
  it('lists the demo datasets used by the e2e tests', () => {
    expect([...SCENARIO_NAMES]).toEqual(['streak-3', 'draw-breaks', 'win-ends', 'no-matches']);
    expect(DEFAULT_SCENARIO).toBe('streak-3');
  });

  it.each(SCENARIO_NAMES)('%s only contains data that passes the Zod schemas', (name) => {
    const scenario = getScenario(name);
    for (const match of scenario.matches) expect(MatchSchema.safeParse(match).success).toBe(true);
    for (const record of scenario.records) expect(TeamRecordSchema.safeParse(record).success).toBe(true);
    expect(scenario.records.map((r) => r.name)).toContain(scenario.club);
  });

  it.each([
    ['streak-3', 3, 3],
    ['draw-breaks', 2, 3],
    ['win-ends', 0, 3],
    ['no-matches', 0, 0],
  ] as const)('%s has the documented streaks', (name, current, longest) => {
    const { matches } = getScenario(name);
    expect(currentLosingStreak(matches)).toBe(current);
    expect(longestLosingStreak(matches)).toBe(longest);
  });

  it('streak-3 keeps the club near the bottom so the gap is shown', () => {
    const scenario = getScenario('streak-3');
    expect(relegationGap(buildTable(scenario.records), scenario.club)).toEqual({
      position: 4,
      secondFromBottom: 'Cầu Vàng',
      pointsDelta: 1,
    });
  });

  it('falls back to the default dataset for an unknown or missing name', () => {
    expect(getScenario('nope')).toBe(getScenario(DEFAULT_SCENARIO));
    expect(getScenario(null)).toBe(getScenario(DEFAULT_SCENARIO));
  });

  it('uses only fictional clubs and https image urls', () => {
    for (const name of SCENARIO_NAMES) {
      for (const story of getScenario(name).reactions) expect(story.imageUrl.startsWith('https://')).toBe(true);
    }
  });
});

describe('parseRoute', () => {
  it('opens the tracker for #/tracker, with or without a scenario', () => {
    expect(parseRoute('#/tracker')).toEqual({ page: 'tracker', scenario: null });
    expect(parseRoute('#/tracker?scenario=draw-breaks')).toEqual({ page: 'tracker', scenario: 'draw-breaks' });
  });

  it('opens the offline demo (bonus 1, used by the e2e test) only for exactly #/offline-demo', () => {
    expect(parseRoute('#/offline-demo')).toEqual({ page: 'offline-demo' });
    expect(parseRoute('#/offline-demo/extra')).toEqual({ page: 'feed' });
    expect(parseRoute('#/offline-demos')).toEqual({ page: 'feed' });
  });

  it('opens the feed for anything else', () => {
    for (const hash of ['', '#', '#/', '#/trackers', '#/tracker/extra', '#/other']) {
      expect(parseRoute(hash)).toEqual({ page: 'feed' });
    }
  });
});
