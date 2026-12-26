import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createMcpHttpHandler, type McpHttpOptions } from './mcpHttp.js';

export interface StartMcpHttpServerOptions extends McpHttpOptions {
  port?: number;
  /** Mặc định chỉ lắng nghe vòng lặp cục bộ; đừng đổi sang 0.0.0.0 khi chưa có xác thực. */
  host?: string;
}

export interface RunningMcpHttpServer {
  host: string;
  port: number;
  address: AddressInfo;
  close(): Promise<void>;
}

const DEFAULT_MAX_BODY = 64 * 1024;

function isOrigin(value: string): boolean {
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
}

/** `MCP_ALLOWED_ORIGINS`: danh sách origin cách nhau bằng dấu phẩy; không có thì rỗng (chặn mọi yêu cầu từ trình duyệt). */
export function parseAllowedOrigins(value: string | undefined): string[] {
  const origins = (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '');
  for (const origin of origins) {
    if (!isOrigin(origin)) throw new Error(`Not a valid origin (expected scheme://host[:port], no wildcard or path): ${origin}`);
  }
  return origins;
}

/** Đọc thân yêu cầu nhưng dừng ngay khi vượt giới hạn, để không nạp cả thân khổng lồ vào bộ nhớ. */
async function readBody(req: IncomingMessage, maxBytes: number): Promise<string | null> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    total += chunk.length;
    if (total > maxBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json', Connection: 'close' });
  res.end(JSON.stringify(body));
}

export async function startMcpHttpServer(options: StartMcpHttpServerOptions): Promise<RunningMcpHttpServer> {
  const { port = 3333, host = '127.0.0.1', ...gateOptions } = options;
  const maxBodyBytes = gateOptions.maxBodyBytes ?? DEFAULT_MAX_BODY;
  const gate = createMcpHttpHandler(gateOptions);

  const server = createHttpServer((req, res) => {
    void (async () => {
      try {
        const hasBody = req.method === 'POST';
        const text = hasBody ? await readBody(req, maxBodyBytes) : undefined;
        if (text === null) {
          sendJson(res, 413, { error: 'body_too_large' });
          return;
        }
        const headers = new Headers();
        for (const [name, value] of Object.entries(req.headers)) {
          if (Array.isArray(value)) value.forEach((item) => headers.append(name, item));
          else if (value !== undefined) headers.set(name, value);
        }
        const request = new Request(`http://${req.headers.host ?? 'invalid'}${req.url ?? '/'}`, {
          method: req.method ?? 'GET',
          headers,
          ...(text === undefined ? {} : { body: text }),
        });
        const response = await gate.fetch(request);
        res.writeHead(response.status, Object.fromEntries(response.headers));
        if (response.body) {
          for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) res.write(chunk);
        }
        res.end();
      } catch {
        // Không lộ chi tiết lỗi nội bộ cho client.
        if (!res.headersSent) sendJson(res, 400, { error: 'bad_request' });
        else res.end();
      }
    })();
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      resolve();
    });
  });
  const address = server.address() as AddressInfo;

  return {
    host,
    port: address.port,
    address,
    async close() {
      await gate.close();
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
        server.closeAllConnections();
      });
    },
  };
}
