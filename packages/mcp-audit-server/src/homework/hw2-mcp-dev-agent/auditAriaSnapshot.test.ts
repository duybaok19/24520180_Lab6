import { describe, expect, it } from 'vitest';
import { auditAriaSnapshot } from './auditAriaSnapshot.js';

const good = `
- main:
  - heading "Tiêu đề" [level=1]
  - heading "Mục 1" [level=2]
  - button "Gửi"
  - link "Trang chủ"
  - textbox "Chú thích"
  - img "Ảnh chụp bảng điểm"
`;

describe('auditAriaSnapshot', () => {
  it('reports nothing for a well formed page', () => {
    expect(auditAriaSnapshot(good)).toEqual([]);
  });

  it('flags a button without a name, with its line number', () => {
    const text = '- main:\n  - heading "A" [level=1]\n  - button';
    expect(auditAriaSnapshot(text)).toEqual([{ rule: 'unnamed_button', line: 3, role: 'button' }]);
  });

  it('flags a button that only has a ref or children but no name', () => {
    const text = '- main:\n  - heading "A" [level=1]\n  - button [ref=e3]:\n    - img\n  - button:';
    const rules = auditAriaSnapshot(text).map((v) => v.rule);
    expect(rules.filter((rule) => rule === 'unnamed_button')).toHaveLength(2);
  });

  it('reads names from the quoted key form that Playwright uses when a name contains a colon', () => {
    const text = `- main:\n  - heading "A" [level=1]\n  - 'button "Xem: Hiệp 1"': Hiệp 1`;
    expect(auditAriaSnapshot(text)).toEqual([]);
  });

  it('still audits entries written in the quoted key form', () => {
    const text = `- main:\n  - heading "A" [level=1]\n  - 'heading "Mục: 3" [level=3]'`;
    expect(auditAriaSnapshot(text)).toEqual([{ rule: 'skipped_heading_level', line: 3, role: 'heading', name: 'Mục: 3' }]);
  });

  it('flags unnamed links, form controls and images', () => {
    const text = '- main:\n  - heading "A" [level=1]\n  - link\n  - textbox\n  - checkbox\n  - combobox:\n  - img';
    expect(auditAriaSnapshot(text).map((v) => v.rule)).toEqual([
      'unnamed_link',
      'unnamed_form_control',
      'unnamed_form_control',
      'unnamed_form_control',
      'unnamed_image',
    ]);
  });

  it('reports a missing main landmark', () => {
    const text = '- heading "A" [level=1]\n- button "OK"';
    expect(auditAriaSnapshot(text).map((v) => v.rule)).toEqual(['missing_main']);
  });

  it('reports a missing h1 and multiple h1', () => {
    expect(auditAriaSnapshot('- main:\n  - heading "A" [level=2]').map((v) => v.rule)).toEqual(['missing_h1']);
    const two = auditAriaSnapshot('- main:\n  - heading "A" [level=1]\n  - heading "B" [level=1]');
    expect(two).toEqual([{ rule: 'multiple_h1', line: 3, role: 'heading', name: 'B' }]);
  });

  it('reports a skipped heading level but allows going back up', () => {
    const skipped = auditAriaSnapshot('- main:\n  - heading "A" [level=1]\n  - heading "C" [level=3]');
    expect(skipped).toEqual([{ rule: 'skipped_heading_level', line: 3, role: 'heading', name: 'C' }]);
    const fine = auditAriaSnapshot(
      '- main:\n  - heading "A" [level=1]\n  - heading "B" [level=2]\n  - heading "C" [level=3]\n  - heading "D" [level=2]',
    );
    expect(fine).toEqual([]);
  });

  it('ignores plain text nodes that mention a role word', () => {
    const text = '- main:\n  - heading "A" [level=1]\n  - text: button link textbox';
    expect(auditAriaSnapshot(text)).toEqual([]);
  });

  it('treats an empty snapshot as a missing main landmark and h1', () => {
    expect(auditAriaSnapshot('').map((v) => v.rule)).toEqual(['missing_main', 'missing_h1']);
  });
});
