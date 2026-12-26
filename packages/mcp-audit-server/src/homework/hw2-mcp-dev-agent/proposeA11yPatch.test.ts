import { describe, expect, it } from 'vitest';
import { proposeA11yPatch } from './proposeA11yPatch.js';

describe('proposeA11yPatch', () => {
  it('turns a clickable div into a button and keeps its other attributes', () => {
    const source = 'export function A() {\n  return <div className="x" onClick={go}>Mở</div>;\n}';
    const result = proposeA11yPatch('src/A.tsx', source);
    expect(result.patched).toBe(
      'export function A() {\n  return <button type="button" className="x" onClick={go}>Mở</button>;\n}',
    );
    expect(result.changes).toEqual([{ line: 2, from: 'div', to: 'button' }]);
  });

  it('writes a unified diff with context lines', () => {
    const source = 'export function A() {\n  return <div className="x" onClick={go}>Mở</div>;\n}';
    expect(proposeA11yPatch('src/A.tsx', source).diff).toBe(
      [
        '--- a/src/A.tsx',
        '+++ b/src/A.tsx',
        '@@ -1,3 +1,3 @@',
        ' export function A() {',
        '-  return <div className="x" onClick={go}>Mở</div>;',
        '+  return <button type="button" className="x" onClick={go}>Mở</button>;',
        ' }',
        '',
      ].join('\n'),
    );
  });

  it('pairs the right closing tag when divs are nested', () => {
    const source = ['<div onClick={open}>', '  <div className="icon" />', '  <div>Mở</div>', '</div>'].join('\n');
    const result = proposeA11yPatch('a.tsx', source);
    expect(result.patched).toBe(
      ['<button type="button" onClick={open}>', '  <div className="icon" />', '  <div>Mở</div>', '</button>'].join('\n'),
    );
  });

  it('handles an arrow function with a greater-than sign inside the attribute', () => {
    const source = '<div onClick={() => count > 1 && go()}>Đi</div>';
    expect(proposeA11yPatch('a.tsx', source).patched).toBe(
      '<button type="button" onClick={() => count > 1 && go()}>Đi</button>',
    );
  });

  it('patches every clickable div in the file', () => {
    const source = '<div onClick={a}>A</div>\n<div onClick={b}>B</div>';
    const result = proposeA11yPatch('a.tsx', source);
    expect(result.patched).toBe('<button type="button" onClick={a}>A</button>\n<button type="button" onClick={b}>B</button>');
    expect(result.changes).toHaveLength(2);
  });

  it('leaves divs without onClick, with a role, or self closing untouched', () => {
    const source = ['<div className="box">x</div>', '<div role="button" onClick={a}>x</div>', '<div onClick={a} />'].join('\n');
    const result = proposeA11yPatch('a.tsx', source);
    expect(result.patched).toBe(source);
    expect(result.changes).toEqual([]);
    expect(result.diff).toBe('');
  });

  it('skips a clickable div whose closing tag cannot be found instead of corrupting the file', () => {
    const source = '<div onClick={a}>sai cấu trúc';
    expect(proposeA11yPatch('a.tsx', source).patched).toBe(source);
  });

  it('keeps unchanged lines far apart in separate hunks', () => {
    const filler = Array.from({ length: 12 }, (_, i) => `// dòng ${i}`);
    const source = ['<div onClick={a}>A</div>', ...filler, '<div onClick={b}>B</div>'].join('\n');
    const hunks = proposeA11yPatch('a.tsx', source).diff.split('\n').filter((line) => line.startsWith('@@'));
    expect(hunks).toHaveLength(2);
  });

  it('merges two nearby changes into one hunk with correct counts', () => {
    const source = ['<div onClick={a}>A</div>', 'x', 'y', '<div onClick={b}>B</div>', 'z'].join('\n');
    const diff = proposeA11yPatch('a.tsx', source).diff.split('\n');
    expect(diff.filter((line) => line.startsWith('@@'))).toEqual(['@@ -1,5 +1,5 @@']);
    expect(diff.filter((line) => line.startsWith('-') && !line.startsWith('---'))).toHaveLength(2);
    expect(diff.filter((line) => line.startsWith('+') && !line.startsWith('+++'))).toHaveLength(2);
  });
});
