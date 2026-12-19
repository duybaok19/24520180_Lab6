import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAuditServer } from './createAuditServer.js';

let base: string;
let root: string;
let client: Client;

async function put(relative: string, content: string): Promise<void> {
  const full = join(root, relative);
  await mkdir(join(full, '..'), { recursive: true });
  await writeFile(full, content);
}

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'audit-server-'));
  root = join(base, 'repo');
  await mkdir(root);
  const server = createAuditServer({ root });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: 'test-client', version: '1.0.0' });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
});

afterEach(async () => {
  await client.close();
  await rm(base, { recursive: true, force: true });
});

describe('audit MCP server', () => {
  it('lists two read only tools with output schemas', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['audit_wcag_buttons', 'check_env_leaks']);
    for (const tool of tools) {
      expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tool.outputSchema).toBeDefined();
    }
  });

  it('check_env_leaks returns structured findings without secret values', async () => {
    const secret = 'AKIA' + 'IOSFODNN7EXAMPLE';
    await put('src/leak.ts', `const k = "${secret}";`);
    await put('.env', 'X=1');
    const result = await client.callTool({ name: 'check_env_leaks', arguments: {} });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      scannedFiles: 2,
      findings: [
        { rule: 'env_file_committed', path: '.env', line: 1 },
        { rule: 'aws_access_key', path: 'src/leak.ts', line: 1 },
      ],
    });
    expect(JSON.stringify(result)).not.toContain(secret);
  });

  it('check_env_leaks reports a clean repo', async () => {
    await put('a.ts', 'export const a = 1;');
    const result = await client.callTool({ name: 'check_env_leaks', arguments: {} });
    expect(result.structuredContent).toEqual({ scannedFiles: 1, findings: [] });
    expect(JSON.stringify(result.content)).toContain('0');
  });

  it('audit_wcag_buttons returns issues for a file inside the root', async () => {
    await put('src/App.tsx', '<div>\n<button></button>\n</div>');
    const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: { path: 'src/App.tsx' } });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      path: 'src/App.tsx',
      issues: [
        { line: 2, reason: 'missing_accessible_name' },
        { line: 2, reason: 'missing_type' },
      ],
    });
  });

  it('audit_wcag_buttons returns isError for a file that does not exist', async () => {
    const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: { path: 'nope.tsx' } });
    expect(result.isError).toBe(true);
  });

  it('audit_wcag_buttons refuses paths outside the root', async () => {
    // Tệp thật nằm ngoài root, để việc bị chặn là do kiểm tra đường dẫn chứ không phải do tệp không tồn tại.
    await writeFile(join(base, 'outside.html'), '<button></button>');
    for (const path of ['../outside.html', join(base, 'outside.html'), 'src/../../outside.html']) {
      const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: { path } });
      expect(result.isError, path).toBe(true);
    }
  });

  it('audit_wcag_buttons refuses to read env files', async () => {
    await put('.env', 'SECRET=nope');
    const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: { path: '.env' } });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result)).not.toContain('nope');
  });

  it('audit_wcag_buttons rejects a missing path argument', async () => {
    const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: {} }).catch((e: unknown) => e);
    const failed = result instanceof Error || (result as { isError?: boolean }).isError === true;
    expect(failed).toBe(true);
  });
});
