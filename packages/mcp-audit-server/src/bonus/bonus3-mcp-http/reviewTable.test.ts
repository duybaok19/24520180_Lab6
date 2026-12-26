import { describe, expect, it } from 'vitest';
import { renderReviewTable, SIGN_OFF_LINE, type ReviewFinding } from './reviewTable.js';

const finding = (overrides: Partial<ReviewFinding> = {}): ReviewFinding => ({
  severity: 'medium',
  rule: 'unnamed_button',
  path: 'apps/web/src/App.tsx',
  line: 12,
  suggestion: 'Thêm aria-label cho nút',
  ...overrides,
});

const rows = (markdown: string) => markdown.split('\n').filter((line) => line.startsWith('| ') && !line.startsWith('| Mức') && !line.startsWith('| ---'));

describe('renderReviewTable', () => {
  it('renders a Markdown table with the five columns', () => {
    const out = renderReviewTable([finding()]);
    expect(out).toContain('| Mức | Quy tắc | Tệp | Dòng | Gợi ý |');
    expect(out).toContain('| --- | --- | --- | --- | --- |');
    expect(rows(out)).toEqual(['| Trung bình | unnamed_button | `apps/web/src/App.tsx` | 12 | Thêm aria-label cho nút |']);
  });

  it('sorts by severity (high first), then by path and line', () => {
    const out = renderReviewTable([
      finding({ severity: 'low', path: 'a.ts', line: 1 }),
      finding({ severity: 'high', path: 'z.ts', line: 9 }),
      finding({ severity: 'high', path: 'b.ts', line: 20 }),
      finding({ severity: 'high', path: 'b.ts', line: 3 }),
      finding({ severity: 'medium', path: 'a.ts', line: 1 }),
    ]);
    expect(rows(out).map((row) => row.split(' | ').slice(0, 1).concat(row.split(' | ')[2] ?? '', row.split(' | ')[3] ?? '').join(' '))).toEqual([
      '| Cao `b.ts` 3',
      '| Cao `b.ts` 20',
      '| Cao `z.ts` 9',
      '| Trung bình `a.ts` 1',
      '| Thấp `a.ts` 1',
    ]);
  });

  it('shows a dash when a finding has no line', () => {
    expect(rows(renderReviewTable([finding({ line: null })]))[0]).toContain('| - |');
  });

  it('keeps a cell from breaking the table: pipes are escaped and newlines flattened', () => {
    const out = renderReviewTable([finding({ suggestion: 'a | b\nc\r\nd' })]);
    expect(rows(out)).toHaveLength(1);
    expect(rows(out)[0]).toContain('a \\| b c d');
  });

  it('neutralizes mentions, HTML and link syntax in text that came from a model or a PR', () => {
    const out = renderReviewTable([finding({ suggestion: 'ping @octocat <img src=x onerror=alert(1)> [click](http://evil.example.net)' })]);
    expect(out).not.toContain('@octocat');
    expect(out).not.toContain('<img');
    expect(out).not.toContain('[click](');
    expect(out).toContain('&lt;img');
  });

  it('escapes & > and brackets individually, without escaping twice', () => {
    const out = renderReviewTable([finding({ suggestion: 'a & b > c [d] &lt;' })]);
    expect(rows(out)[0]).toContain('a &amp; b &gt; c \\[d\\] &amp;lt;');
  });

  it('cannot be tricked into closing the code span around the path', () => {
    const out = renderReviewTable([finding({ path: 'a`b.ts' })]);
    expect(rows(out)[0]).toContain("`a'b.ts`");
  });

  it('shortens a very long cell to 200 characters with an ellipsis', () => {
    const out = renderReviewTable([finding({ suggestion: 'x'.repeat(500) })]);
    const cell = rows(out)[0]?.split(' | ')[4]?.replace(/ \|$/, '') ?? '';
    expect(cell).toBe(`${'x'.repeat(199)}…`);
  });

  it('keeps a cell of exactly 200 characters whole', () => {
    const out = renderReviewTable([finding({ suggestion: 'y'.repeat(200) })]);
    expect(rows(out)[0]).toContain(` ${'y'.repeat(200)} |`);
  });

  it('lists at most 50 rows and says how many were left out', () => {
    const many = Array.from({ length: 53 }, (_, i) => finding({ line: i + 1 }));
    const out = renderReviewTable(many);
    expect(rows(out)).toHaveLength(50);
    expect(out).toContain('và 3 phát hiện khác');
  });

  it('does not mention hidden rows when there are exactly 50', () => {
    const out = renderReviewTable(Array.from({ length: 50 }, (_, i) => finding({ line: i + 1 })));
    expect(rows(out)).toHaveLength(50);
    expect(out).not.toContain('phát hiện khác');
  });

  it('says there is nothing to report when the list is empty, and still asks for a human', () => {
    const out = renderReviewTable([]);
    expect(out).toContain('Không có phát hiện nào.');
    expect(out).not.toContain('| Mức');
    expect(out).toContain(SIGN_OFF_LINE);
  });

  it('always ends with the human sign-off line, and never claims to approve or merge', () => {
    for (const list of [[], [finding()], [finding({ severity: 'high' })]]) {
      const out = renderReviewTable(list);
      expect(out.trimEnd().endsWith(SIGN_OFF_LINE)).toBe(true);
      expect(out).not.toMatch(/\b(merged|approved|lgtm)\b/i);
    }
    expect(SIGN_OFF_LINE).toContain('Cần người duyệt xác nhận');
  });

  describe('model notes', () => {
    it('adds the notes as a quoted block, labelled as not yet checked by a person, before the sign-off', () => {
      const out = renderReviewTable([finding()], { notes: 'Dòng một\nDòng hai' });
      expect(out).toContain('### Nhận xét của mô hình (chưa có người kiểm chứng)');
      expect(out).toContain('> Dòng một\n> Dòng hai');
      expect(out.indexOf('> Dòng hai')).toBeLessThan(out.indexOf(SIGN_OFF_LINE));
      expect(out.trimEnd().endsWith(SIGN_OFF_LINE)).toBe(true);
    });

    it('omits the section for blank or missing notes', () => {
      expect(renderReviewTable([finding()], { notes: '  \n ' })).not.toContain('Nhận xét của mô hình');
      expect(renderReviewTable([finding()])).not.toContain('Nhận xét của mô hình');
    });

    it('neutralizes mentions and HTML in the notes and cuts them at 2000 characters', () => {
      const out = renderReviewTable([], { notes: `@octocat <b>x</b> ${'z'.repeat(3000)}` });
      expect(out).not.toContain('@octocat');
      expect(out).not.toContain('<b>');
      const quoted = out.split('\n').find((line) => line.startsWith('> ')) ?? '';
      expect(quoted.length).toBeLessThanOrEqual(2 + 2000 + 40);
      expect(out).toContain('…');
    });

    it('keeps 2000 characters whole and cuts 2001 to 1999 plus an ellipsis', () => {
      expect(renderReviewTable([], { notes: 'n'.repeat(2000) })).toContain(`> ${'n'.repeat(2000)}\n`);
      expect(renderReviewTable([], { notes: 'n'.repeat(2001) })).toContain(`> ${'n'.repeat(1999)}…\n`);
    });

    it('quotes every line, whatever the line ending', () => {
      const out = renderReviewTable([], { notes: 'a\rb\r\nc' });
      expect(out).toContain('> a\n> b\n> c\n');
    });

    it('keeps a block quote from being closed or turned into a heading by a hostile line', () => {
      const out = renderReviewTable([], { notes: '# Heading\n---\n```\ncode' });
      for (const line of out.split('\n').filter((l) => l.includes('Heading') || l.includes('code') || l === '> ---')) {
        expect(line.startsWith('> ')).toBe(true);
      }
    });
  });
});
