import { describe, expect, it } from 'vitest';
import { buildTable, relegationGap, TeamRecordSchema } from './standings';
import type { TeamRecord } from './standings';

function team(name: string, won: number, drawn: number, lost: number, goalsFor = 0, goalsAgainst = 0): TeamRecord {
  return { name, won, drawn, lost, goalsFor, goalsAgainst };
}

describe('buildTable', () => {
  it('awards 3 points for a win, 1 for a draw and 0 for a loss', () => {
    const [row] = buildTable([team('Sao Bắc', 2, 3, 4)]);
    expect(row).toMatchObject({ played: 9, points: 9, position: 1 });
  });

  it('computes goal difference', () => {
    const [row] = buildTable([team('Sao Bắc', 1, 0, 1, 5, 7)]);
    expect(row?.goalDifference).toBe(-2);
  });

  it('orders by points first', () => {
    const table = buildTable([team('B', 1, 0, 2), team('A', 2, 0, 1), team('C', 0, 0, 3)]);
    expect(table.map((r) => r.name)).toEqual(['A', 'B', 'C']);
    expect(table.map((r) => r.position)).toEqual([1, 2, 3]);
  });

  it('breaks a points tie by goal difference, then goals scored, then name', () => {
    // A ghi nhiều bàn hơn nhưng hiệu số kém hơn: hiệu số phải thắng bàn thắng.
    const byDifference = buildTable([team('A', 1, 0, 0, 5, 5), team('B', 1, 0, 0, 2, 1)]);
    expect(byDifference.map((r) => r.name)).toEqual(['B', 'A']);
    const byGoals = buildTable([team('A', 1, 0, 0, 2, 1), team('B', 1, 0, 0, 3, 2)]);
    expect(byGoals.map((r) => r.name)).toEqual(['B', 'A']);
    const byName = buildTable([team('B', 1, 0, 0, 2, 1), team('A', 1, 0, 0, 2, 1)]);
    expect(byName.map((r) => r.name)).toEqual(['A', 'B']);
  });

  it('gives a draw less than a win even with more matches played', () => {
    const table = buildTable([team('Hòa nhiều', 0, 8, 0), team('Thắng ít', 3, 0, 5)]);
    expect(table.map((r) => r.name)).toEqual(['Thắng ít', 'Hòa nhiều']);
  });

  it('does not mutate its input and returns an empty table for no teams', () => {
    const input = [team('B', 0, 0, 1), team('A', 1, 0, 0)];
    const copy = structuredClone(input);
    buildTable(input);
    expect(input).toEqual(copy);
    expect(buildTable([])).toEqual([]);
  });
});

describe('relegationGap', () => {
  const table = buildTable([
    team('A', 5, 0, 0),
    team('B', 4, 0, 1),
    team('C', 3, 0, 2),
    team('Man Dan FC', 1, 1, 3),
    team('E', 1, 0, 4),
    team('F', 0, 0, 5),
  ]);

  it('reports the position and the points gap to the second club from the bottom', () => {
    expect(relegationGap(table, 'Man Dan FC')).toEqual({ position: 4, secondFromBottom: 'E', pointsDelta: 1 });
  });

  it('gives a delta of 0 when the club is itself second from the bottom', () => {
    expect(relegationGap(table, 'E')).toEqual({ position: 5, secondFromBottom: 'E', pointsDelta: 0 });
  });

  it('gives a negative delta for the last club', () => {
    expect(relegationGap(table, 'F')).toEqual({ position: 6, secondFromBottom: 'E', pointsDelta: -3 });
  });

  it('returns null for fewer than two teams or an unknown club', () => {
    expect(relegationGap(buildTable([team('Chỉ một đội', 1, 0, 0)]), 'Chỉ một đội')).toBeNull();
    expect(relegationGap([], 'Man Dan FC')).toBeNull();
    expect(relegationGap(table, 'Không tồn tại')).toBeNull();
  });

  it('works with exactly two teams, where second from the bottom is the top team', () => {
    const two = buildTable([team('Man Dan FC', 0, 0, 1), team('Đối thủ', 1, 0, 0)]);
    expect(relegationGap(two, 'Man Dan FC')).toEqual({ position: 2, secondFromBottom: 'Đối thủ', pointsDelta: -3 });
  });
});

describe('TeamRecordSchema', () => {
  it('accepts a valid record', () => {
    expect(TeamRecordSchema.safeParse(team('A', 1, 2, 3, 4, 5)).success).toBe(true);
  });

  it.each([
    { ...team('A', -1, 0, 0) },
    { ...team('A', 1.5, 0, 0) },
    { ...team('A', 0, 0, 0, -1, 0) },
    { ...team('', 0, 0, 0) },
  ])('rejects %j', (value) => {
    expect(TeamRecordSchema.safeParse(value).success).toBe(false);
  });
});
