export type AriaRule =
  | 'unnamed_button'
  | 'unnamed_link'
  | 'unnamed_form_control'
  | 'unnamed_image'
  | 'missing_main'
  | 'missing_h1'
  | 'multiple_h1'
  | 'skipped_heading_level';

export interface AriaViolation {
  rule: AriaRule;
  line: number;
  role: string;
  name?: string;
}

const FORM_CONTROLS = new Set(['textbox', 'combobox', 'checkbox', 'radio', 'searchbox', 'slider', 'spinbutton', 'switch']);

interface Entry {
  role: string;
  name: string | undefined;
  level: number | undefined;
}

function parseEntry(raw: string): Entry | null {
  let body = raw;
  // Khi tên chứa dấu hai chấm, Playwright viết cả khóa trong nháy đơn: 'button "Xem: Hiệp 1"': nội dung
  if (body.startsWith("'")) {
    const end = body.lastIndexOf("':");
    const inner = end > 0 ? body.slice(1, end) : body.endsWith("'") ? body.slice(1, -1) : body.slice(1);
    body = inner.replace(/''/g, "'");
  }
  const role = /^([a-z]+)/.exec(body)?.[1];
  if (!role || role === 'text') return null;
  const name = /^[a-z]+ "((?:[^"\\]|\\.)*)"/.exec(body)?.[1];
  const level = /\[level=(\d+)\]/.exec(body)?.[1];
  return { role, name: name === undefined || name.trim() === '' ? undefined : name, level: level ? Number(level) : undefined };
}

export function auditAriaSnapshot(text: string): AriaViolation[] {
  const violations: AriaViolation[] = [];
  let hasMain = false;
  let h1Count = 0;
  let previousLevel = 0;

  text.split(/\r?\n/).forEach((lineText, index) => {
    const line = index + 1;
    const match = /^\s*- (.*)$/.exec(lineText);
    if (!match) return;
    const entry = parseEntry(match[1] ?? '');
    if (!entry) return;
    const base = { line, role: entry.role };
    const named = entry.name === undefined ? base : { ...base, name: entry.name };

    if (entry.role === 'main') hasMain = true;
    if (entry.role === 'button' && entry.name === undefined) violations.push({ rule: 'unnamed_button', ...base });
    if (entry.role === 'link' && entry.name === undefined) violations.push({ rule: 'unnamed_link', ...base });
    if (FORM_CONTROLS.has(entry.role) && entry.name === undefined) violations.push({ rule: 'unnamed_form_control', ...base });
    if (entry.role === 'img' && entry.name === undefined) violations.push({ rule: 'unnamed_image', ...base });

    if (entry.role === 'heading' && entry.level !== undefined) {
      if (entry.level === 1) {
        h1Count += 1;
        if (h1Count > 1) violations.push({ rule: 'multiple_h1', ...named });
      }
      if (previousLevel !== 0 && entry.level > previousLevel + 1) {
        violations.push({ rule: 'skipped_heading_level', ...named });
      }
      previousLevel = entry.level;
    }
  });

  if (!hasMain) violations.push({ rule: 'missing_main', line: 0, role: 'document' });
  if (h1Count === 0) violations.push({ rule: 'missing_h1', line: 0, role: 'document' });
  return violations;
}
