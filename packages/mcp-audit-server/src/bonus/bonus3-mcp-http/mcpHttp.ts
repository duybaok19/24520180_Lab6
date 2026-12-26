import { createMcpHandler, type McpServerFactory } from '@modelcontextprotocol/server';

export interface McpHttpGate {
  fetch(request: Request): Promise<Response>;
  close(): Promise<void>;
}

export interface McpHttpOptions {
  /** Tạo một máy chủ MCP mới cho mỗi yêu cầu (không giữ trạng thái giữa các yêu cầu). */
  createServer: McpServerFactory;
  /** Origin được phép (so khớp nguyên văn). Rỗng nghĩa là chặn mọi yêu cầu từ trình duyệt. */
  allowedOrigins: readonly string[];
  /** Tên máy (không kèm cổng) được phép trong URL/Host; mặc định chỉ máy cục bộ để chống DNS rebinding. */
  allowedHosts?: readonly string[];
  maxBodyBytes?: number;
}

const DEFAULT_HOSTS = ['localhost', '127.0.0.1', '[::1]'] as const;
const DEFAULT_MAX_BODY = 64 * 1024;

function reject(status: number, error: string, headers: Record<string, string> = {}): Response {
  return Response.json({ error }, { status, headers });
}

function isJsonRpcMessage(value: unknown): value is { jsonrpc: '2.0'; method: string } {
  // Mảng (gộp lô) không có khóa jsonrpc nên cũng bị loại ở bước kiểm tra bên dưới.
  if (typeof value !== 'object' || value === null) return false;
  const message = value as Record<string, unknown>;
  return message.jsonrpc === '2.0' && typeof message.method === 'string';
}

export function createMcpHttpHandler({
  createServer,
  allowedOrigins,
  allowedHosts = DEFAULT_HOSTS,
  maxBodyBytes = DEFAULT_MAX_BODY,
}: McpHttpOptions): McpHttpGate {
  const handler = createMcpHandler(createServer);

  return {
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname !== '/mcp') return reject(404, 'not_found');

      // Origin trước mọi kiểm tra khác: trang lạ không thăm dò được lỗi nào khác.
      const origin = request.headers.get('origin');
      if (origin !== null && !allowedOrigins.includes(origin)) return reject(403, 'origin_not_allowed');
      if (!allowedHosts.includes(url.hostname)) return reject(403, 'host_not_allowed');

      if (request.method !== 'POST') return reject(405, 'method_not_allowed', { Allow: 'POST' });

      const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
      if (contentType !== 'application/json') return reject(415, 'unsupported_media_type');

      const declared = Number(request.headers.get('content-length') ?? 0);
      if (declared > maxBodyBytes) return reject(413, 'body_too_large');
      const text = await request.text();
      if (Buffer.byteLength(text) > maxBodyBytes) return reject(413, 'body_too_large');

      let message: unknown;
      try {
        message = JSON.parse(text);
      } catch {
        return reject(400, 'invalid_json');
      }
      if (!isJsonRpcMessage(message)) return reject(400, 'invalid_jsonrpc');

      // SDK 2.6 chỉ đối chiếu Mcp-Method ở chế độ phong bì mới, nên yêu cầu kiểu cũ cũng được kiểm tra ở đây.
      const methodHeader = request.headers.get('mcp-method');
      if (methodHeader !== null && methodHeader !== message.method) return reject(400, 'mcp_method_mismatch');

      return handler.fetch(new Request(request.url, { method: 'POST', headers: request.headers, body: text }));
    },
    close: () => handler.close(),
  };
}
