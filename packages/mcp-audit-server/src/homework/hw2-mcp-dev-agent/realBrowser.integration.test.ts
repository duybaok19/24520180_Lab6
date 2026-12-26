import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDevAgentServer } from './createDevAgentServer.js';
import { createPlaywrightSnapshot } from './playwrightSnapshot.js';

// Trang cố ý có lỗi trợ năng. Dữ liệu hư cấu, không có thông tin thật.
const brokenPage = `<!doctype html><html lang="vi"><body>
<div><h3>Bảng điểm</h3><button></button><a href="/x"></a><img src="/a.png"></div>
</body></html>`;

let server: Server;
let baseUrl = '';
let browserAvailable = false;

beforeAll(async () => {
  server = createServer((_req, res) => {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(brokenPage);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  try {
    await createPlaywrightSnapshot()(baseUrl);
    browserAvailable = true;
  } catch {
    browserAvailable = false; // Không có trình duyệt (CI chưa cài, máy ảo bị chặn tải): bỏ qua test tích hợp.
  }
}, 60_000);

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('real browser integration', () => {
  it('audits a live page through the MCP tool and finds the planted problems', async (ctx) => {
    if (!browserAvailable) ctx.skip();
    const mcp = createDevAgentServer({ root: process.cwd(), getAriaSnapshot: createPlaywrightSnapshot() });
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'it', version: '1.0.0' });
    await Promise.all([mcp.connect(serverSide), client.connect(clientSide)]);
    const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: baseUrl } });
    await client.close();
    expect(result.isError).toBeFalsy();
    const rules = (result.structuredContent as { violations: { rule: string }[] }).violations.map((v) => v.rule);
    expect(rules).toEqual(expect.arrayContaining(['unnamed_button', 'unnamed_link', 'unnamed_image', 'missing_main', 'missing_h1']));
  }, 60_000);
});
