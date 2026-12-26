import { McpServer } from '@modelcontextprotocol/server';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseAllowedOrigins, startMcpHttpServer, type RunningMcpHttpServer } from './mcpNodeServer.js';

function pingServer() {
  const server = new McpServer({ name: 'test-server', version: '0.0.1' });
  server.registerTool('ping', { description: 'Replies with pong', inputSchema: z.object({}) }, async () => ({
    content: [{ type: 'text', text: 'pong' }],
  }));
  return server;
}

let running: RunningMcpHttpServer | undefined;
afterEach(async () => {
  await running?.close();
  running = undefined;
});

async function start(allowedOrigins: string[] = ['https://app.example.com'], maxBodyBytes?: number) {
  running = await startMcpHttpServer({ createServer: pingServer, allowedOrigins, port: 0, ...(maxBodyBytes ? { maxBodyBytes } : {}) });
  return running;
}

const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
const listTools = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

describe('startMcpHttpServer', () => {
  it('listens on the loopback address only', async () => {
    const server = await start();
    expect(server.host).toBe('127.0.0.1');
    expect(server.port).toBeGreaterThan(0);
  });

  it('serves tools/list over a real socket', async () => {
    const server = await start();
    const res = await fetch(`http://127.0.0.1:${server.port}/mcp`, { method: 'POST', headers, body: listTools });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('"ping"');
  });

  it('rejects a foreign Origin with 403 over a real socket', async () => {
    const server = await start();
    const res = await fetch(`http://127.0.0.1:${server.port}/mcp`, {
      method: 'POST',
      headers: { ...headers, origin: 'https://evil.example.net' },
      body: listTools,
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'origin_not_allowed' });
  });

  it('rejects a spoofed Host header (DNS rebinding) over a real socket', async () => {
    const server = await start();
    const http = await import('node:http');
    const status = await new Promise<number>((resolve, reject) => {
      const req = http.request(
        { host: '127.0.0.1', port: server.port, path: '/mcp', method: 'POST', headers: { ...headers, host: 'rebind.example.net' } },
        (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        },
      );
      req.on('error', reject);
      req.end(listTools);
    });
    expect(status).toBe(403);
  });

  it('answers 405 for GET and keeps serving afterwards', async () => {
    const server = await start();
    const url = `http://127.0.0.1:${server.port}/mcp`;
    expect((await fetch(url, { headers })).status).toBe(405);
    expect((await fetch(url, { method: 'POST', headers, body: listTools })).status).toBe(200);
  });

  it('stops reading a body that is far over the limit (413) instead of buffering it', async () => {
    const server = await start();
    const res = await fetch(`http://127.0.0.1:${server.port}/mcp`, { method: 'POST', headers, body: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
  });

  it('accepts a body of exactly the limit and refuses one byte more', async () => {
    const server = await start(['https://app.example.com'], listTools.length);
    const url = `http://127.0.0.1:${server.port}/mcp`;
    expect((await fetch(url, { method: 'POST', headers, body: listTools })).status).toBe(200);
    expect((await fetch(url, { method: 'POST', headers, body: `${listTools} ` })).status).toBe(413);
  });

  it('close() stops accepting connections', async () => {
    const server = await start();
    const { port } = server;
    await server.close();
    running = undefined;
    await expect(fetch(`http://127.0.0.1:${port}/mcp`, { method: 'POST', headers, body: listTools })).rejects.toThrow();
  });

  it('reports the real port when asked for port 0', async () => {
    const server = await start();
    expect((server.address as AddressInfo).port).toBe(server.port);
  });
});

describe('parseAllowedOrigins', () => {
  it('splits a comma list, trims it and drops empty entries', () => {
    expect(parseAllowedOrigins(' https://a.example.com , ,https://b.example.com,')).toEqual(['https://a.example.com', 'https://b.example.com']);
  });

  it('is empty for an unset or blank value (so every browser request is refused)', () => {
    expect(parseAllowedOrigins(undefined)).toEqual([]);
    expect(parseAllowedOrigins('  ')).toEqual([]);
  });

  it('refuses a wildcard or a value that is not an origin', () => {
    expect(() => parseAllowedOrigins('*')).toThrow(/origin/i);
    expect(() => parseAllowedOrigins('https://a.example.com/path')).toThrow(/origin/i);
    expect(() => parseAllowedOrigins('app.example.com')).toThrow(/origin/i);
  });
});
