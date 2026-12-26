export interface PatchChange {
  line: number;
  from: 'div';
  to: 'button';
}

export interface PatchProposal {
  patched: string;
  diff: string;
  changes: PatchChange[];
}

/** Đọc thẻ mở bắt đầu tại `start` (ký tự '<'), bỏ qua '>' nằm trong {...} hoặc chuỗi. Trả vị trí ngay sau '>'. */
function readOpenTag(source: string, start: number): { end: number; selfClosing: boolean } | null {
  let braces = 0;
  let quote: string | null = null;
  for (let i = start; i < source.length; i += 1) {
    const char = source[i];
    if (quote) {
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'" || char === '`') {
      quote = char;
    } else if (char === '{') {
      braces += 1;
    } else if (char === '}') {
      braces -= 1;
    } else if (char === '>' && braces === 0) {
      return { end: i + 1, selfClosing: source[i - 1] === '/' };
    }
  }
  return null;
}

/** Tìm vị trí '</div>' khớp với thẻ mở kết thúc tại `from`, tính cả div lồng nhau. */
function findClosingDiv(source: string, from: number): number | null {
  let depth = 1;
  let i = from;
  while (i < source.length) {
    const nextOpen = source.indexOf('<div', i);
    const nextClose = source.indexOf('</div>', i);
    if (nextClose === -1) return null;
    if (nextOpen !== -1 && nextOpen < nextClose && /[\s>/]/.test(source[nextOpen + 4] ?? '')) {
      const tag = readOpenTag(source, nextOpen);
      if (!tag) return null;
      if (!tag.selfClosing) depth += 1;
      i = tag.end;
    } else {
      depth -= 1;
      if (depth === 0) return nextClose;
      i = nextClose + '</div>'.length;
    }
  }
  return null;
}

function makeUnifiedDiff(path: string, before: string, after: string): string {
  if (before === after) return '';
  const a = before.split('\n');
  const b = after.split('\n');
  const CONTEXT = 3;
  const changed: number[] = [];
  a.forEach((line, index) => {
    if (line !== b[index]) changed.push(index);
  });

  const hunks: Array<[number, number]> = [];
  for (const index of changed) {
    const start = Math.max(0, index - CONTEXT);
    const end = Math.min(a.length - 1, index + CONTEXT);
    const last = hunks[hunks.length - 1];
    if (last && start <= last[1] + 1) last[1] = end;
    else hunks.push([start, end]);
  }

  const out = [`--- a/${path}`, `+++ b/${path}`];
  for (const [start, end] of hunks) {
    const count = end - start + 1;
    out.push(`@@ -${start + 1},${count} +${start + 1},${count} @@`);
    for (let i = start; i <= end; i += 1) {
      if (a[i] === b[i]) out.push(` ${a[i] ?? ''}`);
      else out.push(`-${a[i] ?? ''}`, `+${b[i] ?? ''}`);
    }
  }
  return `${out.join('\n')}\n`;
}

export function proposeA11yPatch(path: string, source: string): PatchProposal {
  const edits: Array<{ at: number; remove: number; insert: string }> = [];
  const changes: PatchChange[] = [];

  let cursor = 0;
  for (;;) {
    const start = source.indexOf('<div', cursor);
    if (start === -1) break;
    cursor = start + 4;
    if (!/[\s>]/.test(source[start + 4] ?? '')) continue;
    const tag = readOpenTag(source, start);
    if (!tag || tag.selfClosing) continue;
    const attributes = source.slice(start + 4, tag.end - 1);
    if (!/\bonClick\s*=/.test(attributes) || /\brole\s*=/.test(attributes)) continue;
    const close = findClosingDiv(source, tag.end);
    if (close === null) continue;

    edits.push({ at: start, remove: 4, insert: '<button type="button"' });
    edits.push({ at: close, remove: '</div>'.length, insert: '</button>' });
    changes.push({ line: source.slice(0, start).split('\n').length, from: 'div', to: 'button' });
  }

  let patched = source;
  for (const edit of edits.sort((x, y) => y.at - x.at)) {
    patched = patched.slice(0, edit.at) + edit.insert + patched.slice(edit.at + edit.remove);
  }
  return { patched, diff: makeUnifiedDiff(path, source, patched), changes };
}
