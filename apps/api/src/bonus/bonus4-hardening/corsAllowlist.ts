import type { RequestHandler } from 'express';

function assertExactOrigin(entry: string): void {
  let parsed: URL;
  try {
    parsed = new URL(entry);
  } catch {
    throw new Error(`Invalid CORS origin: ${JSON.stringify(entry)}`);
  }
  // `origin` chuẩn hóa chữ hoa, cổng mặc định và bỏ dấu `/` cuối; khác chuỗi gốc nghĩa là có đường dẫn hoặc dấu thừa.
  if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || parsed.origin !== entry) {
    throw new Error(`CORS origin must look like https://host[:port] with no path: ${JSON.stringify(entry)}`);
  }
}

export function corsAllowlist(origins: readonly string[]): RequestHandler {
  if (origins.length === 0) throw new Error('CORS allowlist must not be empty');
  for (const origin of origins) assertExactOrigin(origin);
  const allowed = new Set(origins);

  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('Origin');
    if (origin === undefined) {
      next();
      return;
    }
    const isAllowed = allowed.has(origin);
    if (isAllowed) res.setHeader('Access-Control-Allow-Origin', origin);

    if (req.method === 'OPTIONS' && req.get('Access-Control-Request-Method') !== undefined) {
      if (!isAllowed) {
        res.status(403).json({ error: 'origin_not_allowed' });
        return;
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Max-Age', '600');
      res.status(204).end();
      return;
    }
    next();
  };
}
