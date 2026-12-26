import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import { darkTheme } from './darkTheme';

const textPairs = [
  ['text', 'background'],
  ['text', 'surface'],
  ['mutedText', 'background'],
  ['mutedText', 'surface'],
  ['link', 'background'],
  ['link', 'surface'],
  ['errorText', 'background'],
  ['errorText', 'surface'],
  ['buttonText', 'buttonBackground'],
] as const;

const componentPairs = [
  ['focusRing', 'background'],
  ['focusRing', 'surface'],
  ['border', 'background'],
  ['border', 'surface'],
] as const;

describe('dark theme contrast (WCAG 1.4.3 and 1.4.11)', () => {
  it.each(textPairs)('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(contrastRatio(darkTheme[fg], darkTheme[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(componentPairs)('%s against %s is at least 3:1', (fg, bg) => {
    expect(contrastRatio(darkTheme[fg], darkTheme[bg])).toBeGreaterThanOrEqual(3);
  });
});

describe('styles.css', () => {
  // vitest.config có `css: false` nên `?raw` trả chuỗi rỗng; đọc thẳng tệp bằng đường dẫn thư mục hiện tại.
  const css = readFileSync(join(import.meta.dirname, 'styles.css'), 'utf8');

  it('defines every theme colour as a custom property with the same value', () => {
    for (const [name, value] of Object.entries(darkTheme)) {
      const variable = `--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
      expect(css, variable).toMatch(new RegExp(`${variable}:\\s*${value};`, 'i'));
    }
  });

  it('gives every interactive element a 44x44 target', () => {
    expect(css).toMatch(/button[^{]*\{[^}]*min-height:\s*44px/s);
    expect(css).toMatch(/button[^{]*\{[^}]*min-width:\s*44px/s);
  });

  it('draws a visible focus ring of at least 2px with an offset', () => {
    const rule = /:focus-visible\s*\{([^}]*)\}/s.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/outline:\s*(\d+)px solid var\(--focus-ring\)/);
    expect(Number(/outline:\s*(\d+)px/.exec(rule)?.[1])).toBeGreaterThanOrEqual(2);
    expect(rule).toMatch(/outline-offset:\s*2px/);
  });

  it('never removes the outline without replacing it', () => {
    expect(css).not.toMatch(/outline:\s*(none|0)/);
  });

  it('respects the reduced motion preference', () => {
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
  });
});
