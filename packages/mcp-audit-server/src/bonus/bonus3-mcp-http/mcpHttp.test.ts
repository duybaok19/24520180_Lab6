import { McpServer } from '@modelcontextprotocol/server';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createMcpHttpHandler, type McpHttpGate } from './mcpHttp.js';

const ORIGIN = 'https://app.example.com';
const jsonHeaders = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };

function pingServer() {
  const server = new McpServer({ name: 'test-server', version: '0.0.1' });
  server.registerTool(
    'ping',
    { description: 'Replies with pong', inputSchema: z.object({}), annotations: { readOnlyHint: true } },
    async () => ({ content: [{ type: 'text', text: 'pong' }] }),
  );
  return server;
}

let gate: McpHttpGate | undefined;
afterEach(async () => {
  await gate?.close();
  gate = undefined;
});

function setup(options: { allowedOrigins?: string[]; maxBodyBytes?: number } = {}) {
  gate = createMcpHttpHandler({ createServer: pingServer, allowedOrigins: [ORIGIN], ...options });
  return gate;
}

function post(body: unknown, headers: Record<string, string> = {}, url = 'http://127.0.0.1:3333/mcp') {
  return new Request(url, { method: 'POST', headers: { ...jsonHeaders, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
}

const listTools = { jsonrpc: '2.0', id: 2, method: 'tools/list' };
const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } },
};

describe('createMcpHttpHandler', () => {
  describe('serving MCP statelessly over POST /mcp', () => {
    it('answers initialize', async () => {
      const res = await setup().fetch(post(initialize));
      expect(res.status).toBe(200);
      expect(await res.text()).toContain('"protocolVersion"');
    });

    it('lists and calls tools without any session', async () => {
      const handler = setup();
      const listed = await handler.fetch(post(listTools, { 'mcp-protocol-version': '2025-11-25' }));
      expect(listed.status).toBe(200);
      expect(await listed.text()).toContain('"ping"');
      const called = await handler.fetch(
        post({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'ping', arguments: {} } }, { 'mcp-protocol-version': '2025-11-25' }),
      );
      expect(called.status).toBe(200);
      expect(await called.text()).toContain('pong');
    });

    it('does not hand out a session id', async () => {
      const res = await setup().fetch(post(initialize));
      expect(res.headers.get('mcp-session-id')).toBeNull();
    });
  });

  describe('Origin validation', () => {
    it('answers 403 for an Origin that is not on the allowlist, without running the server', async () => {
      const res = await setup().fetch(post(listTools, { origin: 'https://evil.example.net' }));
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: 'origin_not_allowed' });
    });

    it('matches the Origin exactly (no substring, scheme or port tricks)', async () => {
      const handler = setup();
      for (const origin of ['https://app.example.com.evil.net', 'http://app.example.com', 'https://app.example.com:8443', 'null']) {
        expect((await handler.fetch(post(listTools, { origin }))).status).toBe(403);
      }
    });

    it('lets an allowed Origin through', async () => {
      expect((await setup().fetch(post(listTools, { origin: ORIGIN }))).status).toBe(200);
    });

    it('lets a request without Origin through (non-browser client)', async () => {
      expect((await setup().fetch(post(listTools))).status).toBe(200);
    });

    it('blocks every browser request when the allowlist is empty', async () => {
      const handler = setup({ allowedOrigins: [] });
      expect((await handler.fetch(post(listTools, { origin: ORIGIN }))).status).toBe(403);
      expect((await handler.fetch(post(listTools))).status).toBe(200);
    });

    it('checks the Origin before anything else, so a hostile page cannot probe other errors', async () => {
      const res = await setup().fetch(post('not json', { origin: 'https://evil.example.net' }));
      expect(res.status).toBe(403);
    });
  });

  describe('Host validation (DNS rebinding)', () => {
    it('rejects a Host that is not local', async () => {
      const res = await setup().fetch(post(listTools, {}, 'http://rebind.example.net:3333/mcp'));
      expect(res.status).toBe(403);
    });

    it.each(['http://localhost:3333/mcp', 'http://127.0.0.1/mcp', 'http://[::1]:3333/mcp'])('accepts %s', async (url) => {
      expect((await setup().fetch(post(listTools, {}, url))).status).toBe(200);
    });
  });

  describe('request shape', () => {
    it('is 404 for any other path', async () => {
      expect((await setup().fetch(post(listTools, {}, 'http://127.0.0.1:3333/other'))).status).toBe(404);
      expect((await setup().fetch(post(listTools, {}, 'http://127.0.0.1:3333/mcp/extra'))).status).toBe(404);
    });

    it('allows only POST (405 with Allow: POST for GET and DELETE)', async () => {
      const handler = setup();
      for (const method of ['GET', 'DELETE', 'PUT']) {
        const res = await handler.fetch(new Request('http://127.0.0.1:3333/mcp', { method, headers: jsonHeaders }));
        expect(res.status).toBe(405);
        expect(res.headers.get('allow')).toBe('POST');
      }
    });

    it('requires a JSON content type (415), ignoring case and parameters', async () => {
      const handler = setup();
      const res = await handler.fetch(post(JSON.stringify(listTools), { 'content-type': 'text/plain' }));
      expect(res.status).toBe(415);
      expect(await res.json()).toEqual({ error: 'unsupported_media_type' });
      for (const contentType of ['Application/JSON', 'application/json; charset=utf-8', ' application/json ']) {
        expect((await handler.fetch(post(listTools, { 'content-type': contentType }))).status).toBe(200);
      }
    });

    it('rejects a body over the limit (413), by header and by actual size', async () => {
      const handler = setup({ maxBodyBytes: 200 });
      const big = JSON.stringify({ ...listTools, params: { pad: 'x'.repeat(500) } });
      const byBody = await handler.fetch(post(big));
      expect(byBody.status).toBe(413);
      expect(await byBody.json()).toEqual({ error: 'body_too_large' });
      expect((await handler.fetch(post(big, { 'content-length': '10' }))).status).toBe(413);
    });

    it('trusts a Content-Length above the limit even when the body that follows is small', async () => {
      const res = await setup({ maxBodyBytes: 200 }).fetch(post(listTools, { 'content-length': '1000' }));
      expect(res.status).toBe(413);
      expect(await res.json()).toEqual({ error: 'body_too_large' });
    });

    it('accepts a Content-Length exactly at the limit', async () => {
      const body = JSON.stringify(listTools);
      const handler = setup({ maxBodyBytes: body.length });
      expect((await handler.fetch(post(body, { 'content-length': String(body.length) }))).status).toBe(200);
    });

    it('accepts a body exactly at the limit', async () => {
      const body = JSON.stringify(listTools);
      const handler = setup({ maxBodyBytes: body.length });
      expect((await handler.fetch(post(body))).status).toBe(200);
    });

    it('rejects a body that is not JSON (400 invalid_json)', async () => {
      const res = await setup().fetch(post('{nope'));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'invalid_json' });
    });

    it.each([
      ['an object without jsonrpc', { hello: 'world' }],
      ['an unknown jsonrpc version', { jsonrpc: '1.0', id: 1, method: 'tools/list' }],
      ['a method that is not a string', { jsonrpc: '2.0', id: 1, method: 5 }],
      ['a missing method', { jsonrpc: '2.0', id: 1 }],
      ['an array (no batching)', [listTools]],
      ['null', null],
      ['a bare string', 'tools/list'],
    ])('rejects %s (400 invalid_jsonrpc)', async (_label, body) => {
      const res = await setup().fetch(post(JSON.stringify(body)));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'invalid_jsonrpc' });
    });
  });

  describe('MCP headers', () => {
    it('rejects an unsupported MCP-Protocol-Version (400)', async () => {
      const res = await setup().fetch(post(listTools, { 'mcp-protocol-version': '1999-01-01' }));
      expect(res.status).toBe(400);
    });

    it('accepts a missing MCP-Protocol-Version (backward compatible)', async () => {
      expect((await setup().fetch(post(listTools))).status).toBe(200);
    });

    it('rejects an Mcp-Method that disagrees with the body (400)', async () => {
      const res = await setup().fetch(post(listTools, { 'mcp-protocol-version': '2025-11-25', 'mcp-method': 'tools/call' }));
      expect(res.status).toBe(400);
    });

    it('accepts an Mcp-Method that matches the body', async () => {
      const res = await setup().fetch(post(listTools, { 'mcp-protocol-version': '2025-11-25', 'mcp-method': 'tools/list' }));
      expect(res.status).toBe(200);
    });
  });
});
