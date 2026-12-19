import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { collectFiles } from './collectFiles.js';

let root: string;

async function put(relative: string, content: string | Buffer): Promise<void> {
  const full = join(root, relative);
  await mkdir(join(full, '..'), { recursive: true });
  await writeFile(full, content);
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'collect-files-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('collectFiles', () => {
  it('returns relative paths with content, sorted', async () => {
    await put('b.ts', 'b');
    await put('src/a.ts', 'a');
    const files = await collectFiles(root);
    expect(files).toEqual([
      { path: 'b.ts', content: 'b' },
      { path: 'src/a.ts', content: 'a' },
    ]);
  });

  it('skips node_modules, .git, dist and coverage', async () => {
    for (const dir of ['node_modules/x', '.git/hooks', 'dist', 'coverage']) await put(`${dir}/f.js`, 'x');
    await put('keep.ts', 'k');
    expect((await collectFiles(root)).map((f) => f.path)).toEqual(['keep.ts']);
  });

  it('skips files larger than 200 KB', async () => {
    await put('big.txt', 'a'.repeat(200 * 1024 + 1));
    await put('ok.txt', 'a'.repeat(200 * 1024));
    expect((await collectFiles(root)).map((f) => f.path)).toEqual(['ok.txt']);
  });

  it('skips binary files', async () => {
    await put('image.png', Buffer.from([0x89, 0x50, 0x00, 0x47, 0x00]));
    expect(await collectFiles(root)).toEqual([]);
  });

  it('returns .env files with empty content so secrets are never read', async () => {
    await put('.env', 'SECRET=value-that-must-not-be-read');
    await put('apps/api/.env.local', 'X=1');
    await put('.env.example', 'X=');
    const files = await collectFiles(root);
    expect(files).toEqual([
      { path: '.env', content: '' },
      { path: '.env.example', content: 'X=' },
      { path: 'apps/api/.env.local', content: '' },
    ]);
  });
});
