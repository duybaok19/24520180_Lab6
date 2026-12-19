import { describe, expect, it } from 'vitest';
import { scanEnvLeaks } from './scanEnvLeaks.js';

// Các giá trị dưới đây là mẫu công khai trong tài liệu, ghép chuỗi để không giống khóa thật.
const awsKey = 'AKIA' + 'IOSFODNN7EXAMPLE';
const pemHeader = '-----BEGIN ' + 'RSA PRIVATE KEY-----';

describe('scanEnvLeaks', () => {
  it('returns nothing for clean files', () => {
    expect(scanEnvLeaks([{ path: 'a.ts', content: 'const a = process.env.MONGODB_URI;\n' }])).toEqual([]);
  });

  it('finds an AWS access key id with its line', () => {
    const result = scanEnvLeaks([{ path: 'src/s3.ts', content: `const a = 1;\nconst k = "${awsKey}";\n` }]);
    expect(result).toEqual([{ rule: 'aws_access_key', path: 'src/s3.ts', line: 2 }]);
  });

  it('finds a private key block', () => {
    const result = scanEnvLeaks([{ path: 'k.txt', content: `x\n${pemHeader}\nabc\n` }]);
    expect(result).toEqual([{ rule: 'private_key', path: 'k.txt', line: 2 }]);
  });

  it('finds database urls that embed a password', () => {
    const url = 'mongodb+srv://' + 'user:hunter2pass@cluster.example.net/db';
    const result = scanEnvLeaks([{ path: 'db.ts', content: `connect("${url}")` }]);
    expect(result.map((f) => f.rule)).toContain('db_url_with_password');
  });

  it('does not flag a database url without credentials', () => {
    expect(scanEnvLeaks([{ path: 'db.ts', content: 'connect("mongodb://localhost:27017/lab")' }])).toEqual([]);
  });

  it('finds hardcoded secrets but not env lookups or short values', () => {
    const bad = scanEnvLeaks([{ path: 'c.ts', content: `const api_key = "abcd1234efgh5678";` }]);
    expect(bad.map((f) => f.rule)).toEqual(['hardcoded_secret']);
    expect(scanEnvLeaks([{ path: 'c.ts', content: 'const token = process.env.TOKEN;' }])).toEqual([]);
    expect(scanEnvLeaks([{ path: 'c.ts', content: 'const password = "abc";' }])).toEqual([]);
  });

  it('does not flag empty placeholders in .env.example', () => {
    expect(scanEnvLeaks([{ path: '.env.example', content: 'MONGODB_URI=\nPUSHER_SECRET=\n' }])).toEqual([]);
  });

  it('flags a committed .env file without scanning its content', () => {
    const result = scanEnvLeaks([
      { path: '.env', content: `KEY=${awsKey}` },
      { path: 'apps/api/.env.local', content: '' },
    ]);
    expect(result).toEqual([
      { rule: 'env_file_committed', path: '.env', line: 1 },
      { rule: 'env_file_committed', path: 'apps/api/.env.local', line: 1 },
    ]);
  });

  it('never puts the secret value into a finding', () => {
    const result = scanEnvLeaks([{ path: 'x.ts', content: `const k = "${awsKey}";` }]);
    expect(JSON.stringify(result)).not.toContain(awsKey);
  });
});
