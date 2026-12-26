import type { StoryProps } from '../../sprints/sprint-1-evidence-feed/types';
import type { TeamRecord } from './standings';
import type { Match } from './streak';

// Toàn bộ là dữ liệu hư cấu: câu lạc bộ, đội bạn, trận đấu và lời bình đều không có thật.
export const SCENARIO_NAMES = ['streak-3', 'draw-breaks', 'win-ends', 'no-matches'] as const;
export type ScenarioName = (typeof SCENARIO_NAMES)[number];
export const DEFAULT_SCENARIO: ScenarioName = 'streak-3';

export interface Scenario {
  club: string;
  matches: Match[];
  records: TeamRecord[];
  reactions: StoryProps[];
}

const CLUB = 'Man Dan FC';

function season(results: string): Match[] {
  return [...results].map((letter, index) => ({
    playedAt: new Date(Date.UTC(2026, 8, 5 + index * 7, 14)).toISOString(),
    result: letter === 'W' ? 'W' : letter === 'D' ? 'D' : 'L',
  }));
}

function clubRecord(matches: Match[]): TeamRecord {
  const won = matches.filter((m) => m.result === 'W').length;
  const drawn = matches.filter((m) => m.result === 'D').length;
  const lost = matches.filter((m) => m.result === 'L').length;
  return { name: CLUB, won, drawn, lost, goalsFor: won * 2 + drawn, goalsAgainst: lost * 2 + drawn };
}

const rivals: TeamRecord[] = [
  { name: 'Sao Bắc', won: 6, drawn: 0, lost: 0, goalsFor: 14, goalsAgainst: 3 },
  { name: 'Hải Âu', won: 4, drawn: 1, lost: 1, goalsFor: 11, goalsAgainst: 6 },
  { name: 'Đồi Xanh', won: 3, drawn: 0, lost: 3, goalsFor: 8, goalsAgainst: 9 },
  { name: 'Cầu Vàng', won: 1, drawn: 1, lost: 4, goalsFor: 5, goalsAgainst: 12 },
  { name: 'Lúa Mới', won: 0, drawn: 1, lost: 5, goalsFor: 3, goalsAgainst: 13 },
];

const reactions: StoryProps[] = [
  {
    id: 'fan-1',
    title: 'Cổ động viên hát cổ vũ sau trận thua',
    imageUrl: 'https://cdn.example.com/fan-1.jpg',
    verified: false,
    occurredAt: '2026-10-17T16:30:00.000Z',
  },
  {
    id: 'fan-2',
    title: 'Huấn luyện viên xin lỗi người hâm mộ',
    imageUrl: 'https://cdn.example.com/fan-2.jpg',
    verified: true,
    occurredAt: '2026-10-17T18:00:00.000Z',
  },
];

function scenario(results: string): Scenario {
  const matches = season(results);
  return { club: CLUB, matches, records: [...rivals, clubRecord(matches)], reactions };
}

const scenarios: Record<ScenarioName, Scenario> = {
  'streak-3': scenario('WDDLLL'),
  'draw-breaks': scenario('LLLDLL'),
  'win-ends': scenario('LLLW'),
  'no-matches': scenario(''),
};

function isScenarioName(name: string | null): name is ScenarioName {
  return name !== null && (SCENARIO_NAMES as readonly string[]).includes(name);
}

export function getScenario(name: string | null): Scenario {
  return scenarios[isScenarioName(name) ? name : DEFAULT_SCENARIO];
}
