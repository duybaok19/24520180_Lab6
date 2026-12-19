import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { isEnvFile, type SourceFile } from './scanEnvLeaks.js';

const SKIPPED_DIRECTORIES = new Set(['node_modules', '.git', 'dist', 'coverage']);
export const MAX_FILE_BYTES = 200 * 1024;

async function walk(root: string, relative: string, out: SourceFile[]): Promise<void> {
  const entries = await readdir(join(root, relative), { withFileTypes: true });
  for (const entry of entries) {
    const path = relative === '' ? entry.name : `${relative}/${entry.name}`;
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) await walk(root, path, out);
      continue;
    }
    if (!entry.isFile()) continue;
    if (isEnvFile(path)) {
      // Cố ý không đọc nội dung: chỉ cần biết tệp bí mật có nằm trong repo hay không.
      out.push({ path, content: '' });
      continue;
    }
    const full = join(root, path);
    if ((await stat(full)).size > MAX_FILE_BYTES) continue;
    const buffer = await readFile(full);
    if (buffer.includes(0)) continue;
    out.push({ path, content: buffer.toString('utf8') });
  }
}

export async function collectFiles(root: string): Promise<SourceFile[]> {
  const files: SourceFile[] = [];
  await walk(root, '', files);
  return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
