# Bonus Homework 4: Hardening

## Hợp đồng (viết trước khi code)

Phía API (`apps/api`):
1. `securityHeaders()` là middleware Express đặt ở mọi phản hồi:
   - `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` (API chỉ trả JSON nên không cần tải tài nguyên nào).
   - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
   - `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Resource-Policy: same-site`, và không có `X-Powered-By`.
2. `corsAllowlist(origins)` chỉ cho phép đúng các origin trong danh sách (so khớp nguyên văn, không dùng `*`, không so khớp chuỗi con):
   - Origin được phép: phản hồi `Access-Control-Allow-Origin: <origin đó>` và `Vary: Origin`.
   - Preflight `OPTIONS` từ origin được phép trả 204 kèm `Allow-Methods`/`Allow-Headers`; từ origin lạ trả 403.
   - Request thường từ origin lạ vẫn bị chặn ở trình duyệt vì không có header CORS (không trả header, để trình duyệt từ chối).
   - Request không có `Origin` (curl, server-to-server) đi qua bình thường.
   - Danh sách chứa `*` hoặc giá trị không phải origin hợp lệ thì ném lỗi ngay khi khởi tạo.
3. `createV2App` nhận `allowedOrigins` tùy chọn và gắn cả hai middleware.
4. Magic-byte sniffing đã làm ở Sprint 2 (`sniffImageType.ts`, `mediaRouter.ts`).

Phía web (`apps/web`):
5. `createFrameBatcher` gom nhiều token thành một lần cập nhật cho mỗi khung hình (`requestAnimationFrame`), `useStreamedText` dùng nó với `startTransition`, để tránh nhiều `setState` liên tiếp làm tăng INP.
6. `contrastRatio` và `meetsAA` tính tỉ lệ tương phản WCAG; mọi cặp màu trong giao diện tối (`darkTheme`) đạt tối thiểu 4.5:1 (chữ) và các cặp thành phần đạt 3:1.
7. Mọi nút/liên kết tương tác có vùng chạm tối thiểu 44x44 CSS px, có vòng `:focus-visible` rõ (>= 2px), và không có bẫy bàn phím (Tab đi hết một vòng và quay lại).

Ghi chú: slide ghi "4444 CSS pixel" và "4.51", đây là lỗi đánh máy của 44x44 và 4.5:1.

## Cách chạy test
```
npm run test -w @lab6/api -- src/bonus/bonus4-hardening
npm run test -w @lab6/web -- src/bonus/bonus4-hardening
npm run e2e
```
