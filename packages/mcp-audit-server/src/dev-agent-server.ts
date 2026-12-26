import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { resolve } from 'node:path';
import { createDevAgentServer } from './homework/hw2-mcp-dev-agent/createDevAgentServer.js';
import { createPlaywrightSnapshot } from './homework/hw2-mcp-dev-agent/playwrightSnapshot.js';

// Giao thức MCP dùng stdout, nên MỌI log phải đi qua stderr (console.log sẽ làm hỏng kết nối).
const root = resolve(process.argv[2] ?? process.cwd());
const server = createDevAgentServer({ root, getAriaSnapshot: createPlaywrightSnapshot() });

server
  .connect(new StdioServerTransport())
  .then(() => {
    console.error(`lab6-dev-agent MCP server ready (stdio), root: ${root}`);
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'MCP server failed to start');
    process.exit(1);
  });
