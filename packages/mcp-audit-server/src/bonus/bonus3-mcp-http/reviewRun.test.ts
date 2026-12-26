import { describe, expect, it, vi } from 'vitest';
import { mapScanFindings, runReview } from './reviewRun.js';
import { SIGN_OFF_LINE, type ReviewFinding } from './reviewTable.js';

const finding: ReviewFinding = { severity: 'high', rule: 'aws_access_key', path: 'a.ts', line: 3, suggestion: 'x' };

describe('mapScanFindings', () => {
  it('turns scanner findings into high-severity rows with a fix suggestion and no secret value', () => {
    const rows = mapScanFindings([
      { rule: 'aws_access_key', path: 'src/a.ts', line: 3 },
      { rule: 'env_file_committed', path: '.env', line: 1 },
    ]);
    expect(rows).toEqual([
      { severity: 'high', rule: 'aws_access_key', path: 'src/a.ts', line: 3, suggestion: expect.stringContaining('biến môi trường') },
      { severity: 'high', rule: 'env_file_committed', path: '.env', line: 1, suggestion: expect.stringContaining('.gitignore') },
    ]);
  });

  it('has a suggestion for every rule the scanner knows', () => {
    for (const rule of ['aws_access_key', 'private_key', 'db_url_with_password', 'hardcoded_secret', 'env_file_committed'] as const) {
      expect(mapScanFindings([{ rule, path: 'p', line: 1 }])[0]?.suggestion.length).toBeGreaterThan(10);
    }
  });
});

describe('runReview', () => {
  it('renders only the table when no reviewer is configured (for example on a fork)', async () => {
    const out = await runReview({ collectFindings: async () => [finding], prompt: 'p' });
    expect(out).toContain('| Cao | aws_access_key |');
    expect(out).not.toContain('Nhận xét của mô hình');
    expect(out.trimEnd().endsWith(SIGN_OFF_LINE)).toBe(true);
  });

  it('adds the model text as notes, and passes the prompt on', async () => {
    const review = vi.fn(async (_prompt: string) => ({ text: 'Có 1 vấn đề.', toolCalls: 1 }));
    const out = await runReview({ collectFindings: async () => [], reviewer: { review }, prompt: 'Review this' });
    expect(review).toHaveBeenCalledWith('Review this');
    expect(out).toContain('> Có 1 vấn đề.');
  });

  it('still posts the table, with a neutral note, when the model fails, and never repeats the error text', async () => {
    const review = vi.fn(async () => {
      throw new Error('quota exceeded for key AIzaSyFAKE');
    });
    const out = await runReview({ collectFindings: async () => [finding], reviewer: { review }, prompt: 'p' });
    expect(out).toContain('| Cao | aws_access_key |');
    expect(out).toContain('Không gọi được mô hình');
    expect(out).not.toContain('AIzaSy');
    expect(out.trimEnd().endsWith(SIGN_OFF_LINE)).toBe(true);
  });

  it('fails the job when the deterministic scan itself fails (it must not look clean)', async () => {
    await expect(
      runReview({
        collectFindings: async () => {
          throw new Error('scan crashed');
        },
        prompt: 'p',
      }),
    ).rejects.toThrow('scan crashed');
  });
});
