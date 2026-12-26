import { z } from 'zod';

const count = z.number().int().nonnegative();

export const TeamRecordSchema = z.object({
  name: z.string().min(1),
  won: count,
  drawn: count,
  lost: count,
  goalsFor: count,
  goalsAgainst: count,
});

export type TeamRecord = z.infer<typeof TeamRecordSchema>;

export interface TableRow extends TeamRecord {
  position: number;
  played: number;
  points: number;
  goalDifference: number;
}

export function buildTable(records: readonly TeamRecord[]): TableRow[] {
  return records
    .map((record) => ({
      ...record,
      played: record.won + record.drawn + record.lost,
      points: record.won * 3 + record.drawn,
      goalDifference: record.goalsFor - record.goalsAgainst,
      position: 0,
    }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    )
    .map((row, index) => ({ ...row, position: index + 1 }));
}

export interface RelegationGap {
  position: number;
  secondFromBottom: string;
  pointsDelta: number;
}

export function relegationGap(table: readonly TableRow[], club: string): RelegationGap | null {
  const row = table.find((r) => r.name === club);
  // Với dưới 2 đội, chỉ số `length - 2` không tồn tại nên `target` là undefined và hàm trả null.
  const target = table[table.length - 2];
  if (!row || !target) return null;
  return { position: row.position, secondFromBottom: target.name, pointsDelta: row.points - target.points };
}
