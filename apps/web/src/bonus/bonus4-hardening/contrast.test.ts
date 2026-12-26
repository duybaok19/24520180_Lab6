import { describe, expect, it } from 'vitest';
import { contrastRatio, meetsAA } from './contrast';

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for the same colour', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#336699', '#336699')).toBeCloseTo(1, 5);
  });

  it('does not depend on which colour is the foreground', () => {
    expect(contrastRatio('#0f172a', '#f1f5f9')).toBeCloseTo(contrastRatio('#f1f5f9', '#0f172a'), 10);
  });

  it('matches the published WCAG value for #767676 on white (4.54)', () => {
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  it('uses the gamma curve for mid-dark colours (#404040 on black is about 2.02)', () => {
    expect(contrastRatio('#404040', '#000000')).toBeCloseTo(2.02, 1);
  });

  it('accepts short hex and ignores case', () => {
    expect(contrastRatio('#FFF', '#000')).toBeCloseTo(21, 5);
  });

  it.each(['red', '#12345', '#gggggg', '', '#1234567'])('rejects %j', (value) => {
    expect(() => contrastRatio(value, '#ffffff')).toThrow();
  });
});

describe('meetsAA', () => {
  it('needs 4.5 for normal text: 4.54 passes, 4.4 fails', () => {
    expect(meetsAA('#767676', '#ffffff')).toBe(true);
    expect(meetsAA('#777777', '#ffffff')).toBe(false);
  });

  it('needs only 3 for large text and interface components', () => {
    expect(meetsAA('#777777', '#ffffff', 'large')).toBe(true);
    expect(meetsAA('#aaaaaa', '#ffffff', 'large')).toBe(false);
  });
});
