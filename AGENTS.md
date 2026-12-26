# AGENTS.md - 24520180_Lab6

Quy tắc cho mọi AI agent làm việc trong repo này (chuẩn AAIF).

## Công nghệ được phép
- Frontend: React 19 (`createRoot`), TypeScript strict (không `any`), Zod v4, React Router v7
- Backend: Express 5, Mongoose 8, Firebase Admin (xác thực Bearer token)
- Media: Cloudflare R2 / AWS S3 presigned PUT hoặc Cloudinary signed upload
- Realtime: Pusher (nhớ `unbind_all` + `disconnect` khi unmount)
- MCP: `@modelcontextprotocol/server` v2, `registerTool`, `zod/v4`
- Test: Vitest + React Testing Library, Playwright (E2E)
- Quan sát: `@sentry/react` (chỉ bật khi có `VITE_SENTRY_DSN`)

## Lệnh
- Cài đặt: `npm ci`
- Kiểm tra kiểu: `npm run typecheck` (`tsc --noEmit`, 0 lỗi)
- Lint: `npm run lint`
- Unit test: `npm run test`
- E2E: `npm run e2e` (Playwright, chạy trong CI; cần `npx playwright install chromium` lần đầu, hoặc `PW_CHANNEL=chrome` để dùng Chrome cài sẵn)

## Quy trình bắt buộc cho mỗi sub-task
1. Contract (README ngắn) -> 2. Viết test, thấy test ĐỎ đúng lý do -> 3. Viết code tối thiểu cho test XANH -> 4. Refactor.
Mỗi bước 1 commit nhỏ (atomic). Không gộp nhiều việc vào một commit.

## Cấm tuyệt đối
- `gridfs-stream`, `multer-gridfs-storage`, `ReactDOM.render`, Firebase v8, Create React App, MCP v1 `server.tool()`, `maxSteps`.
- Package Node `form-data` trong code trình duyệt (dùng `FormData` có sẵn).
- URL `*.herokuapp.com`.
- Commit secret, khóa API, `.env`. Khóa bí mật chỉ nằm ở biến môi trường của server.
- Tool agent có thể ghi file mà không có `toolApproval: 'user-approval'`.
- Log ra stdout trong MCP stdio (chỉ `console.error`).
- Thêm dependency mới khi chưa hỏi người dùng.

## Giới hạn agent
- Mọi vòng lặp agent phải có `stopWhen` (tối đa 15 bước).
- Tool ghi/đổi file phải có người duyệt tay.
- MCP qua HTTP: kiểm tra `Origin` (sai thì 403) và chỉ bind `127.0.0.1`.

## Kiểm chứng
- Sau mỗi tính năng phải phá thử: cố ý làm hỏng code, test phải ĐỎ; nếu vẫn xanh thì test yếu, phải sửa test.
- Đối chiếu tên API với `node_modules` thật, không dựa vào slide hay trí nhớ.
- Không mở, đọc hay in nội dung `.env`; tool quét chỉ báo đường dẫn và số dòng, không bao giờ in giá trị.

## Dữ liệu
- Dùng dữ liệu hư cấu, không dùng tên hay thông tin người thật.
