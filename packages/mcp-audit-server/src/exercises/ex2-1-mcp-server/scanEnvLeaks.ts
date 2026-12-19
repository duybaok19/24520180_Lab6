export type SourceFile = { path: string; content: string };

export type FindingRule =
  | 'aws_access_key'
  | 'private_key'
  | 'db_url_with_password'
  | 'hardcoded_secret'
  | 'env_file_committed';

// Finding cố ý không có trường chứa giá trị khớp, để báo cáo không làm lộ thêm bí mật.
export type Finding = { rule: FindingRule; path: string; line: number };

const LINE_RULES: ReadonlyArray<{ rule: FindingRule; pattern: RegExp }> = [
  { rule: 'aws_access_key', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { rule: 'private_key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { rule: 'db_url_with_password', pattern: /\bmongodb(?:\+srv)?:\/\/[^/\s:@'"]+:[^@\s'"]+@/ },
  {
    rule: 'hardcoded_secret',
    pattern: /\b(?:secret|password|passwd|token|api[_-]?key)\w*\s*[:=]\s*['"][^'"\s]{8,}['"]/i,
  },
];

export function isEnvFile(path: string): boolean {
  const name = path.split('/').pop() ?? '';
  return /^\.env(\..+)?$/.test(name) && name !== '.env.example';
}

export function scanEnvLeaks(files: readonly SourceFile[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    if (isEnvFile(file.path)) {
      findings.push({ rule: 'env_file_committed', path: file.path, line: 1 });
      continue;
    }
    file.content.split('\n').forEach((text, index) => {
      for (const { rule, pattern } of LINE_RULES) {
        if (pattern.test(text)) findings.push({ rule, path: file.path, line: index + 1 });
      }
    });
  }
  return findings;
}
