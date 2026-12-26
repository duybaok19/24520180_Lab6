import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const entry = fileURLToPath(new URL('../../dev-agent-server.ts', import.meta.url));
const pkgDir = fileURLToPath(new URL('../../..', import.meta.url));

describe('stdio entry src/dev-agent-server.ts', () => {
  it('keeps stdout for JSON-RPC only, logs to stderr, and lists the three tools', async () => {
    const child = spawn(process.execPath, ['--import', 'tsx', entry, pkgDir], { cwd: pkgDir, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));

    const send = (message: object) => child.stdin.write(`${JSON.stringify(message)}\n`);
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'smoke', version: '1.0.0' } },
    });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });

    const deadline = Date.now() + 20_000;
    while (!stdout.includes('"id":2') && Date.now() < deadline) await new Promise((r) => setTimeout(r, 100));
    child.kill();
    await once(child, 'exit');

    const lines = stdout.split('\n').filter((line) => line.trim() !== '');
    const messages = lines.map((line) => JSON.parse(line) as { id?: number; result?: { tools?: { name: string }[] } });
    const list = messages.find((m) => m.id === 2);
    expect(list?.result?.tools?.map((t) => t.name).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);
    expect(stderr).toContain('lab6-dev-agent MCP server ready');
  }, 30_000);
});
