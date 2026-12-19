import { describe, expect, it } from 'vitest';
import { auditWcagButtons } from './auditWcagButtons.js';

describe('auditWcagButtons', () => {
  it('accepts a button with visible text and a type', () => {
    expect(auditWcagButtons('<button type="button">Đăng nhập</button>')).toEqual([]);
  });

  it('accepts an icon only button that has an aria-label', () => {
    expect(auditWcagButtons('<button type="button" aria-label="Đóng"><svg></svg></button>')).toEqual([]);
  });

  it('accepts aria-labelledby', () => {
    expect(auditWcagButtons('<button type="button" aria-labelledby="t"><svg/></button>')).toEqual([]);
  });

  it('reports an empty button', () => {
    const issues = auditWcagButtons('<button type="button"></button>');
    expect(issues.map((i) => i.reason)).toEqual(['missing_accessible_name']);
  });

  it('reports an icon only button without a label', () => {
    const issues = auditWcagButtons('<button type="button"><svg></svg></button>');
    expect(issues.map((i) => i.reason)).toEqual(['missing_accessible_name']);
  });

  it('reports an image with empty alt as no name', () => {
    const issues = auditWcagButtons('<button type="button"><img src="a.png" alt=""></button>');
    expect(issues.map((i) => i.reason)).toEqual(['missing_accessible_name']);
  });

  it('accepts an image with a real alt', () => {
    expect(auditWcagButtons('<button type="button"><img src="a.png" alt="Thích"></button>')).toEqual([]);
  });

  it('rejects an empty aria-label', () => {
    const issues = auditWcagButtons('<button type="button" aria-label=" "><svg/></button>');
    expect(issues.map((i) => i.reason)).toEqual(['missing_accessible_name']);
  });

  it('reports a button without a type', () => {
    const issues = auditWcagButtons('<button>Gửi</button>');
    expect(issues.map((i) => i.reason)).toEqual(['missing_type']);
  });

  it('reports both problems for one button', () => {
    const issues = auditWcagButtons('<button><svg/></button>');
    expect(issues.map((i) => i.reason).sort()).toEqual(['missing_accessible_name', 'missing_type']);
  });

  it('gives the 1-based line of the button and a short snippet', () => {
    const html = '<div>\n  <p>x</p>\n  <button type="button"></button>\n</div>';
    const [issue] = auditWcagButtons(html);
    expect(issue?.line).toBe(3);
    expect(issue?.snippet).toBe('<button type="button"></button>');
  });

  it('treats JSX expressions as text', () => {
    expect(auditWcagButtons('<button type="button">{label}</button>')).toEqual([]);
  });

  it('does not confuse other tags that start with button', () => {
    expect(auditWcagButtons('<buttonGroup></buttonGroup>')).toEqual([]);
  });

  it('does not start a match at a tag that only begins with button', () => {
    const html = '<buttonGroup></buttonGroup><button type="button">OK</button>';
    expect(auditWcagButtons(html)).toEqual([]);
  });

  it('finds several buttons', () => {
    const html = '<button type="button"></button>\n<button type="button">OK</button>\n<button type="button"></button>';
    expect(auditWcagButtons(html).map((i) => i.line)).toEqual([1, 3]);
  });
});
