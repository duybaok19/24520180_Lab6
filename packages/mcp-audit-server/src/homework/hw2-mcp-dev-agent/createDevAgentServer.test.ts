import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDevAgentServer } from './createDevAgentServer.js';

const awsKey = 'AKIA' + 'IOSFODNN7EXAMPLE';

let base: string;
let root: string;
let client: Client;
let getAriaSnapshot: ReturnType<typeof vi.fn<(url: string) => Promise<string>>>;

async function put(relative: string, content: string): Promise<void> {
  const full = join(root, relative);
  await mkdir(join(full, '..'), { recursive: true });
  await writeFile(full, content);
}

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'dev-agent-server-'));
  root = join(base, 'repo');
  await mkdir(root);
  getAriaSnapshot = vi.fn(async () => '- main:\n  - heading "A" [level=1]\n  - button');
  const server = createDevAgentServer({ root, getAriaSnapshot });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: 'test-client', version: '1.0.0' });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
});

afterEach(async () => {
  await client.close();
  await rm(base, { recursive: true, force: true });
});

describe('dev agent MCP server', () => {
  it('exposes exactly the three tools, with output schemas and honest read only hints', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);
    const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));
    expect(byName.scan_env_secrets?.annotations?.readOnlyHint).toBe(true);
    expect(byName.audit_wcag_route?.annotations?.readOnlyHint).toBe(true);
    expect(byName.propose_a11y_patch?.annotations?.readOnlyHint).toBe(false);
    for (const tool of tools) expect(tool.outputSchema).toBeDefined();
  });

  describe('scan_env_secrets', () => {
    it('reports findings with rule, path and line but never the secret value', async () => {
      await put('src/leak.ts', `const k = "${awsKey}";`);
      const result = await client.callTool({ name: 'scan_env_secrets', arguments: {} });
      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toEqual({
        scannedFiles: 1,
        findings: [{ rule: 'aws_access_key', path: 'src/leak.ts', line: 1 }],
      });
      expect(JSON.stringify(result)).not.toContain(awsKey);
    });

    it('flags a committed .env file without reading it', async () => {
      await put('.env', `TOKEN=${awsKey}`);
      const result = await client.callTool({ name: 'scan_env_secrets', arguments: {} });
      expect(result.structuredContent).toEqual({
        scannedFiles: 1,
        findings: [{ rule: 'env_file_committed', path: '.env', line: 1 }],
      });
      expect(JSON.stringify(result)).not.toContain(awsKey);
    });
  });

  describe('audit_wcag_route', () => {
    it('audits a local url and returns structured violations', async () => {
      const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://127.0.0.1:5173/' } });
      expect(result.isError).toBeFalsy();
      expect(getAriaSnapshot).toHaveBeenCalledWith('http://127.0.0.1:5173/');
      expect(result.structuredContent).toEqual({
        url: 'http://127.0.0.1:5173/',
        violationCount: 1,
        violations: [{ rule: 'unnamed_button', line: 3, role: 'button' }],
      });
    });

    it.each([
      'https://example.com/',
      'http://169.254.169.254/latest/meta-data',
      'file:///etc/passwd',
      'http://localhost.evil.com/',
      'http://user:pw@localhost:5173/',
      'javascript:alert(1)',
      'not a url',
    ])('refuses %s and never opens a browser', async (url) => {
      const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url } });
      expect(result.isError).toBe(true);
      expect(getAriaSnapshot).not.toHaveBeenCalled();
    });

    it('accepts localhost and the ipv6 loopback', async () => {
      for (const url of ['http://localhost:3000/', 'https://localhost/', 'http://[::1]:5173/']) {
        const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url } });
        expect(result.isError, url).toBeFalsy();
      }
    });

    it('returns isError with a short message when the browser step fails', async () => {
      getAriaSnapshot.mockRejectedValueOnce(new Error('net::ERR_CONNECTION_REFUSED at /home/secret/path'));
      const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://localhost:9/' } });
      expect(result.isError).toBe(true);
      expect(JSON.stringify(result.content)).not.toContain('/home/secret');
    });
  });

  describe('propose_a11y_patch', () => {
    const source = 'export const A = () => <div className="x" onClick={go}>Mở</div>;\n';

    it('is a dry run by default: returns the diff and leaves the file alone', async () => {
      await put('src/A.tsx', source);
      const result = await client.callTool({ name: 'propose_a11y_patch', arguments: { path: 'src/A.tsx' } });
      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toMatchObject({ path: 'src/A.tsx', applied: false, changeCount: 1 });
      expect(String((result.structuredContent as { diff: string }).diff)).toContain('+export const A = () => <button type="button"');
      expect(await readFile(join(root, 'src/A.tsx'), 'utf8')).toBe(source);
    });

    it('writes the patched file only when apply is true', async () => {
      await put('src/A.tsx', source);
      const result = await client.callTool({ name: 'propose_a11y_patch', arguments: { path: 'src/A.tsx', apply: true } });
      expect(result.structuredContent).toMatchObject({ applied: true, changeCount: 1 });
      expect(await readFile(join(root, 'src/A.tsx'), 'utf8')).toBe(
        'export const A = () => <button type="button" className="x" onClick={go}>Mở</button>;\n',
      );
    });

    it('does nothing and says so when there is nothing to fix', async () => {
      await put('src/B.tsx', '<button type="button">OK</button>\n');
      const result = await client.callTool({ name: 'propose_a11y_patch', arguments: { path: 'src/B.tsx', apply: true } });
      expect(result.structuredContent).toMatchObject({ applied: false, changeCount: 0, diff: '' });
    });

    it.each(['../outside.tsx', '/etc/passwd.tsx', 'src/../../outside.tsx'])('refuses the path %s', async (path) => {
      const result = await client.callTool({ name: 'propose_a11y_patch', arguments: { path, apply: true } });
      expect(result.isError).toBe(true);
    });

    it('never touches a real file outside the root, by relative or absolute path', async () => {
      const outside = join(base, 'outside.tsx');
      const original = '<div onClick={a}>x</div>\n';
      await writeFile(outside, original);
      for (const path of ['../outside.tsx', outside]) {
        const result = await client.callTool({ name: 'propose_a11y_patch', arguments: { path, apply: true } });
        expect(result.isError, path).toBe(true);
      }
      expect(await readFile(outside, 'utf8')).toBe(original);
    });

    it('refuses env files and unsupported extensions, and reports a missing file', async () => {
      await put('.env', 'A=1');
      await put('config/.env.html', '<div onClick={a}>x</div>');
      await put('src/a.ts', 'export {}');
      for (const path of ['.env', 'config/.env.html', 'src/a.ts', 'src/missing.tsx']) {
        const result = await client.callTool({ name: 'propose_a11y_patch', arguments: { path, apply: true } });
        expect(result.isError, path).toBe(true);
      }
      expect(await readFile(join(root, '.env'), 'utf8')).toBe('A=1');
      expect(await readFile(join(root, 'config/.env.html'), 'utf8')).toBe('<div onClick={a}>x</div>');
    });
  });
});
