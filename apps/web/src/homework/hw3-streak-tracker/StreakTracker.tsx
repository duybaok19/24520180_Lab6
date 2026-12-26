import { useState } from 'react';
import { StoriesStrip } from '../../sprints/sprint-1-evidence-feed/StoriesStrip';
import type { StoryProps } from '../../sprints/sprint-1-evidence-feed/types';
import { buildTable, relegationGap } from './standings';
import type { RelegationGap, TeamRecord } from './standings';
import { currentLosingStreak, longestLosingStreak } from './streak';
import type { Match } from './streak';

interface StreakTrackerProps {
  club: string;
  matches: Match[];
  records: TeamRecord[];
  reactions: StoryProps[];
}

function describeGap(gap: RelegationGap): string {
  const { pointsDelta } = gap;
  const how = pointsDelta > 0 ? `hơn ${pointsDelta} điểm` : pointsDelta < 0 ? `kém ${-pointsDelta} điểm` : 'bằng điểm';
  return `Xếp thứ ${gap.position}; đội xếp thứ hai từ dưới lên: ${gap.secondFromBottom} (${how}).`;
}

export function StreakTracker({ club, matches, records, reactions }: StreakTrackerProps) {
  const [selected, setSelected] = useState<StoryProps | null>(null);
  const table = buildTable(records);
  const gap = relegationGap(table, club);

  return (
    <main>
      <h1>{club}: theo dõi chuỗi thua</h1>
      <div role="status">
        {matches.length === 0 ? (
          <p>Chưa có trận nào.</p>
        ) : (
          <>
            <p>Chuỗi thua hiện tại: {currentLosingStreak(matches)} trận</p>
            <p>Chuỗi thua dài nhất mùa: {longestLosingStreak(matches)} trận</p>
          </>
        )}
      </div>
      <p>{gap ? describeGap(gap) : 'Chưa đủ dữ liệu bảng xếp hạng.'}</p>

      <table>
        <caption>Bảng xếp hạng</caption>
        <thead>
          <tr>
            <th scope="col">Hạng</th>
            <th scope="col">Đội</th>
            <th scope="col">Trận</th>
            <th scope="col">Hiệu số</th>
            <th scope="col">Điểm</th>
          </tr>
        </thead>
        <tbody>
          {table.map((row) => (
            <tr key={row.name} aria-current={row.name === club ? 'true' : undefined}>
              <td>{row.position}</td>
              <th scope="row">{row.name}</th>
              <td>{row.played}</td>
              <td>{row.goalDifference}</td>
              <td>{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Phản ứng của cổ động viên</h2>
      <StoriesStrip stories={reactions} onSelect={setSelected} />
      {selected ? <p role="status">Đang xem: {selected.title}</p> : null}
    </main>
  );
}
