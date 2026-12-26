import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { StoryProps } from '../../sprints/sprint-1-evidence-feed/types';
import { StreakTracker } from './StreakTracker';
import type { Match } from './streak';
import type { TeamRecord } from './standings';

const CLUB = 'Man Dan FC';

function season(...results: ('W' | 'D' | 'L')[]): Match[] {
  return results.map((result, index) => ({
    playedAt: new Date(Date.UTC(2026, 8, 1 + index * 7)).toISOString(),
    result,
  }));
}

function team(name: string, won: number, drawn: number, lost: number): TeamRecord {
  return { name, won, drawn, lost, goalsFor: won * 2, goalsAgainst: lost * 2 };
}

const records = [team('Sao Bắc', 6, 0, 0), team('Hải Âu', 4, 1, 1), team('Đồi Xanh', 2, 1, 3), team(CLUB, 1, 1, 4), team('Cầu Vàng', 0, 2, 4), team('Lúa Mới', 0, 0, 6)];

const reactions: StoryProps[] = [
  {
    id: 'r1',
    title: 'Cổ động viên bình tĩnh sau trận thua',
    imageUrl: 'https://cdn.example.com/r1.jpg',
    verified: false,
    occurredAt: '2026-10-10T12:00:00.000Z',
  },
];

function renderTracker(matches: Match[], teamRecords: TeamRecord[] = records) {
  return render(<StreakTracker club={CLUB} matches={matches} records={teamRecords} reactions={reactions} />);
}

describe('StreakTracker', () => {
  it('has exactly one h1 naming the club', () => {
    renderTracker(season('L'));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(CLUB);
  });

  it('announces the current and longest losing streak in a live status region', () => {
    renderTracker(season('L', 'L', 'W', 'L', 'L', 'L'));
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Chuỗi thua hiện tại: 3 trận');
    expect(status).toHaveTextContent('Chuỗi thua dài nhất mùa: 3 trận');
  });

  it('shows 0 after a draw ends the streak', () => {
    renderTracker(season('L', 'L', 'L', 'D'));
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Chuỗi thua hiện tại: 0 trận');
    expect(status).toHaveTextContent('Chuỗi thua dài nhất mùa: 3 trận');
  });

  it('says there are no matches yet instead of a misleading 0', () => {
    renderTracker([]);
    expect(screen.getByRole('status')).toHaveTextContent('Chưa có trận nào');
  });

  it('describes the gap to the second club from the bottom in words', () => {
    renderTracker(season('L'));
    const gap = screen.getByText(/Xếp thứ 4/);
    expect(gap).toHaveTextContent('đội xếp thứ hai từ dưới lên: Cầu Vàng');
    expect(gap).toHaveTextContent('hơn 2 điểm');
  });

  it('describes a negative gap and an equal gap differently', () => {
    renderTracker(season('L'), [team('A', 3, 0, 0), team('B', 2, 0, 1), team(CLUB, 0, 0, 3), team('C', 1, 0, 2)]);
    expect(screen.getByText(/Xếp thứ 4/)).toHaveTextContent('kém 3 điểm');
  });

  it('says "bằng điểm" when the club is itself second from the bottom', () => {
    renderTracker(season('L'), [team('A', 3, 0, 0), team('B', 2, 0, 1), team(CLUB, 1, 0, 2), team('C', 0, 0, 3)]);
    const gap = screen.getByText(/Xếp thứ 3/);
    expect(gap).toHaveTextContent('đội xếp thứ hai từ dưới lên: Man Dan FC (bằng điểm)');
  });

  it('says so when there is not enough standings data', () => {
    renderTracker(season('L'), [team(CLUB, 0, 0, 1)]);
    expect(screen.getByText('Chưa đủ dữ liệu bảng xếp hạng.')).toBeInTheDocument();
  });

  it('renders an accessible standings table with a caption and column headers', () => {
    renderTracker(season('L'));
    const table = screen.getByRole('table', { name: 'Bảng xếp hạng' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Hạng', 'Đội', 'Trận', 'Hiệu số', 'Điểm']);
    expect(within(table).getAllByRole('row')).toHaveLength(records.length + 1);
    for (const header of within(table).getAllByRole('columnheader')) expect(header).toHaveAttribute('scope', 'col');
  });

  it('marks only the club row with aria-current', () => {
    renderTracker(season('L'));
    const current = screen.getAllByRole('row').filter((row) => row.getAttribute('aria-current') === 'true');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent(CLUB);
  });

  it('lets people open a fan reaction and announces which one is shown', async () => {
    const user = userEvent.setup();
    renderTracker(season('L'));
    await user.click(screen.getByRole('button', { name: 'Xem diễn biến: Cổ động viên bình tĩnh sau trận thua' }));
    expect(screen.getByText('Đang xem: Cổ động viên bình tĩnh sau trận thua')).toBeInTheDocument();
  });
});
