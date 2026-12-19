# Exercise 2.1 - Custom MCP Server v2

MCP server chỉ đọc, giúp agent kiểm tra repo: rò rỉ bí mật và nút thiếu tên truy cập (WCAG).
Dùng `@modelcontextprotocol/server` 2.x: `McpServer`, `registerTool` với `z.object(...)` (dạng raw shape bị đánh dấu deprecated), Zod 4.

## Contract

### 1. `scanEnvLeaks.ts` (hàm thuần)
- `scanEnvLeaks(files: { path: string; content: string }[]): Finding[]`.
- `Finding = { rule, path, line }` và KHÔNG chứa giá trị bí mật (kể cả bản rút gọn).
- Rule: `aws_access_key` (AKIA + 16 ký tự), `private_key` (khối `BEGIN ... PRIVATE KEY`), `db_url_with_password` (`mongodb://user:pass@`, `mongodb+srv://...`), `hardcoded_secret` (`secret|password|token|api_key` gán chuỗi dài từ 8 ký tự).
- Mẫu rỗng như `MONGODB_URI=` hoặc `process.env.X` KHÔNG bị báo.
- Tệp `.env`, `.env.local`... (trừ `.env.example`) được báo `env_file_committed`, và nội dung KHÔNG được đọc hay quét.

### 2. `auditWcagButtons.ts` (hàm thuần)
- `auditWcagButtons(html: string): ButtonIssue[]`, `ButtonIssue = { line, snippet, reason: 'missing_accessible_name' | 'missing_type' }`.
- `<button>` cần tên truy cập: có chữ nhìn thấy, hoặc `aria-label`/`aria-labelledby` không rỗng.
- Nút chỉ chứa icon/ảnh không có `aria-label`, hoặc ảnh `alt=""`, bị báo `missing_accessible_name`.
- `<button>` không có `type` bị báo `missing_type`.
- Giới hạn đã biết: phân tích bằng chuỗi, không thay cho Playwright/axe; JSX `{...}` được coi là có chữ; `<button />` tự đóng không được quét.

### 3. `collectFiles.ts`
- `collectFiles(root): Promise<{ path: string; content: string }[]>`, đường dẫn tương đối so với `root`.
- Bỏ qua `node_modules`, `.git`, `dist`, `coverage`, tệp lớn hơn 200 KB và tệp nhị phân.
- Tệp `.env*` (trừ `.env.example`) trả về với `content: ''`.

### 4. `createAuditServer.ts`
- `createAuditServer({ root })` trả `McpServer` có hai tool chỉ đọc:
  - `check_env_leaks` (không có input): `structuredContent = { findings, scannedFiles }`.
  - `audit_wcag_buttons` (input `{ path }`): `path` tương đối trong `root`; ra ngoài root hoặc không tồn tại thì `isError: true` kèm thông báo, không ném lỗi.
- Cả hai có `outputSchema`, `annotations.readOnlyHint = true`, và `content` văn bản tóm tắt khớp với `structuredContent`.

### 5. `server.ts`
- Chạy bằng stdio. Mọi log ghi ra `stderr`, tuyệt đối không `console.log` (làm hỏng giao thức trên `stdout`).
- Kiểm tra Origin (403) chỉ áp dụng khi chạy qua HTTP; bản stdio này không mở cổng nên không cần.

## Cách chạy test
```bash
npm run test -w @lab6/mcp-audit-server
npm run typecheck -w @lab6/mcp-audit-server
npm run lint -w @lab6/mcp-audit-server
```
