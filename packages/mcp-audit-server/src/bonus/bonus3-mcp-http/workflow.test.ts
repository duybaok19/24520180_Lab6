import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = join(import.meta.dirname, '..', '..', '..', '..', '..');
const workflow = readFileSync(join(repoRoot, '.github', 'workflows', 'pr-review.yml'), 'utf8');
const lines = workflow.split('\n');

/** Phần văn bản của một job, từ dòng "  <tên>:" đến job kế tiếp. */
function jobText(name: string): string {
  const start = lines.findIndex((line) => line === `  ${name}:`);
  expect(start, `job ${name} exists`).toBeGreaterThan(-1);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^ {2}[a-z][a-z-]*:$/.test(line));
  return rest.slice(0, end === -1 ? undefined : end).join('\n');
}

describe('pr-review.yml zero-trust rules', () => {
  it('is triggered by pull_request only, never by pull_request_target or workflow_run', () => {
    expect(workflow).toMatch(/^on:\n {2}pull_request:/m);
    expect(workflow).not.toMatch(/pull_request_target|workflow_run|issue_comment|\bpush:/);
  });

  it('grants the token read-only by default and write on pull requests only in the review job', () => {
    expect(workflow).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(workflow).not.toMatch(/write-all|contents: write|id-token|actions: write|checks: write|statuses: write/);
    const writes = lines.filter((line) => line.includes(': write'));
    expect(writes).toEqual(['      pull-requests: write']);
    expect(jobText('review')).toContain('pull-requests: write');
    expect(jobText('preview-checks')).not.toContain('write');
  });

  it('never checks out with a persisted token', () => {
    const checkouts = lines.filter((line) => line.includes('actions/checkout')).length;
    const noPersist = lines.filter((line) => line.trim() === 'persist-credentials: false').length;
    expect(checkouts).toBeGreaterThan(0);
    expect(noPersist).toBe(checkouts);
  });

  it('uses the secret only in the one review step, and only for pull requests from the same repository', () => {
    const uses = lines.filter((line) => line.includes('secrets.'));
    expect(uses).toEqual(['          GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}']);
    expect(workflow).not.toContain('secrets.GITHUB_TOKEN');
    expect(jobText('preview-checks')).not.toContain('secrets.');
    expect(jobText('review')).toContain('if: github.event.pull_request.head.repo.full_name == github.repository');
  });

  it('has no step that merges, approves, pushes or closes anything', () => {
    expect(workflow).not.toMatch(/gh pr (merge|review|close)|pulls\.(merge|createReview|update)|createReview|automerge|auto-merge|--admin|git push|enable-pull-request-automerge/i);
    expect(workflow).not.toMatch(/event:\s*['"]?APPROVE/);
  });

  it('does not put attacker-controlled PR fields into a script (injection)', () => {
    expect(workflow).not.toMatch(/github\.event\.pull_request\.(title|body|head\.ref|head\.label|user)|github\.head_ref|github\.event\.comment|github\.event\.review/);
  });

  it('only uses actions from the actions/ organization', () => {
    const used = lines.filter((line) => line.trim().startsWith('- uses:') || line.trim().startsWith('uses:')).map((line) => line.trim().replace(/^- /, ''));
    expect(used.length).toBeGreaterThan(0);
    for (const line of used) expect(line).toMatch(/^uses: actions\//);
  });

  it('limits how long each job can run, and cancels superseded runs', () => {
    expect(jobText('preview-checks')).toContain('timeout-minutes:');
    expect(jobText('review')).toContain('timeout-minutes:');
    expect(workflow).toContain('cancel-in-progress: true');
  });

  it('runs the Playwright accessibility and web-vitals checks on the production build and keeps the traces', () => {
    const job = jobText('preview-checks');
    expect(job).toContain('npm run e2e');
    expect(job).toContain("E2E_PREVIEW: '1'");
    expect(job).toContain('actions/upload-artifact@v4');
    expect(job).toContain('if: always()');
  });

  it('runs the review only after the checks, and tells people a human must still review', () => {
    expect(jobText('review')).toContain('needs: preview-checks');
    expect(workflow).toContain('a human still has to review and approve');
  });
});
