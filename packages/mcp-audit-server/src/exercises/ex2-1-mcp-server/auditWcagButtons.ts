export type ButtonIssueReason = 'missing_accessible_name' | 'missing_type';

export type ButtonIssue = { line: number; snippet: string; reason: ButtonIssueReason };

const BUTTON_PATTERN = /<button(\s[^>]*)?>([\s\S]*?)<\/button>/g;

function hasAttribute(attributes: string, name: string): boolean {
  return new RegExp(`(?:^|\\s)${name}\\s*=`).test(attributes);
}

function attributeValue(attributes: string, name: string): string | undefined {
  const match = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attributes);
  return match ? (match[1] ?? match[2] ?? '') : undefined;
}

function hasAccessibleName(attributes: string, inner: string): boolean {
  if ((attributeValue(attributes, 'aria-label') ?? '').trim() !== '') return true;
  if ((attributeValue(attributes, 'aria-labelledby') ?? '').trim() !== '') return true;
  for (const image of inner.matchAll(/<img\b[^>]*>/g)) {
    if ((attributeValue(image[0], 'alt') ?? '').trim() !== '') return true;
  }
  const visibleText = inner.replace(/<[^>]*>/g, '').trim();
  return visibleText !== '';
}

export function auditWcagButtons(html: string): ButtonIssue[] {
  const issues: ButtonIssue[] = [];
  for (const match of html.matchAll(BUTTON_PATTERN)) {
    const attributes = match[1] ?? '';
    const inner = match[2] ?? '';
    const line = html.slice(0, match.index).split('\n').length;
    const snippet = match[0].length > 120 ? `${match[0].slice(0, 117)}...` : match[0];
    if (!hasAccessibleName(attributes, inner)) issues.push({ line, snippet, reason: 'missing_accessible_name' });
    if (!hasAttribute(attributes, 'type')) issues.push({ line, snippet, reason: 'missing_type' });
  }
  return issues;
}
