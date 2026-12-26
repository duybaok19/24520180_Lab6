export type Route = { page: 'feed' } | { page: 'tracker'; scenario: string | null };

/** `#/tracker` hoặc `#/tracker?scenario=<tên>`; mọi hash khác mở trang bảng tin. */
export function parseRoute(hash: string): Route {
  const match = /^#\/tracker(?:\?(.*))?$/.exec(hash);
  if (!match) return { page: 'feed' };
  return { page: 'tracker', scenario: new URLSearchParams(match[1] ?? '').get('scenario') };
}
