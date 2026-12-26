# Homework 2 - MCP server 3 tool và QA agent

## Contract
1. `auditAriaSnapshot(text)` nhận cây trợ năng dạng YAML của Playwright (`locator.ariaSnapshot()`; `page.accessibility.snapshot()` đã bị gỡ khỏi Playwright mới) và trả danh sách `{ rule, line, role, name? }`:
   `unnamed_button`, `unnamed_link`, `unnamed_form_control`, `unnamed_image`, `missing_main`, `missing_h1`, `multiple_h1`, `skipped_heading_level`.
2. `proposeA11yPatch(path, source)` đổi `<div onClick=...>...</div>` (không có `role`) thành `<button type="button" ...>...</button>`, tìm thẻ đóng đúng cặp kể cả khi có `<div>` lồng nhau, và trả `{ patched, diff, changes }` với `diff` dạng unified. Không đổi gì khi không có mẫu cần sửa.
3. Server MCP `createDevAgentServer({ root, getAriaSnapshot })` có đúng 3 tool, đều có `outputSchema` và `structuredContent`:
   - `scan_env_secrets`: chỉ đọc, dùng bộ quét có sẵn, không bao giờ trả giá trị bí mật.
   - `audit_wcag_route`: chỉ đọc, nhận `url`; chỉ chấp nhận http(s) tới `localhost`, `127.0.0.1` hoặc `[::1]` (chặn SSRF); lỗi dự kiến trả `isError: true`.
   - `propose_a11y_patch`: KHÔNG chỉ đọc. Mặc định chỉ trả diff (dry run); chỉ ghi file khi `apply: true`. Đường dẫn phải nằm trong `root`, từ chối file `.env`, chỉ nhận `.tsx/.jsx/.html`.
4. `createQaAgent({ model, tools })`: `ToolLoopAgent` dừng ở 15 bước, `scan_env_secrets` và `audit_wcag_route` chạy tự động, `propose_a11y_patch` luôn cần `user-approval`; tool lạ cũng cần duyệt.
5. Lối vào stdio `src/dev-agent-server.ts`: stdout chỉ có JSON-RPC, log đi qua stderr.
6. Tích hợp thật: `playwrightSnapshot` mở Chromium không giao diện, lấy cây trợ năng của trang đang chạy (test tích hợp chạy khi có trình duyệt).

## Cách chạy test
```
npm run test -w @lab6/mcp-audit-server -- src/homework/hw2-mcp-dev-agent
```
