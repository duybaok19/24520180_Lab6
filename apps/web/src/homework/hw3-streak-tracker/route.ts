export type Route = { page: 'feed' } | { page: 'tracker'; scenario: string | null } | { page: 'offline-demo' };

/** `#/tracker` hoặc `#/tracker?scenario=<tên>`; `#/offline-demo` là trang thử hàng đợi offline (cho e2e); mọi hash khác mở trang bảng tin. */
export function parseRoute(hash: string): Route {
  if (hash === '#/offline-demo') return { page: 'offline-demo' };
  const match = /^#\/tracker(?:\?(.*))?$/.exec(hash);
  if (!match) return { page: 'feed' };
  return { page: 'tracker', scenario: new URLSearchParams(match[1] ?? '').get('scenario') };
}
