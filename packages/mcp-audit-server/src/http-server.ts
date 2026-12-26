import { resolve } from 'node:path';
import { createDevAgentServer } from './homework/hw2-mcp-dev-agent/createDevAgentServer.js';
import { createPlaywrightSnapshot } from './homework/hw2-mcp-dev-agent/playwrightSnapshot.js';
import { parseAllowedOrigins, startMcpHttpServer } from './bonus/bonus3-mcp-http/mcpNodeServer.js';

// Máy chủ MCP Streamable HTTP không trạng thái, chỉ nghe 127.0.0.1.
// MCP_ALLOWED_ORIGINS (tùy chọn): các origin trình duyệt được gọi, cách nhau bằng dấu phẩy.
const root = resolve(process.argv[2] ?? process.cwd());
const getAriaSnapshot = createPlaywrightSnapshot();

startMcpHttpServer({
  createServer: () => createDevAgentServer({ root, getAriaSnapshot }),
  allowedOrigins: parseAllowedOrigins(process.env.MCP_ALLOWED_ORIGINS),
  port: Number(process.env.MCP_PORT ?? 3333),
})
  .then((server) => {
    console.error(`lab6-dev-agent MCP server ready at http://${server.host}:${server.port}/mcp, root: ${root}`);
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'MCP HTTP server failed to start');
    process.exit(1);
  });
