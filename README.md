# 24520180_Lab6

Lab 6 - Media Social Architecture, AI Agents for Web Dev & 2026 Career Readiness.
Phan Lê Duy Bảo - MSSV 24520180 - Môn Phát triển ứng dụng Web (UIT).

## Cấu trúc
```
AGENTS.md  project-rules.md  AI_FAILURE_AUDIT.md  TASK_DECOMPOSITION.md
.github/workflows/ci.yml          Ex 3.1: CI gates
docs/                             Ex 3.1 và Ex 3.2
apps/web/src/                     React 19 + TypeScript strict
  exercises/ex0-1-..., ex0-2-...
  sprints/sprint-1-..., sprint-2-...
  homework/hw1-media-social, hw3-streak-tracker
  bonus/bonus1-offline (hàng đợi offline, IndexedDB), bonus4-hardening (WCAG, dark theme)
  lib/                            firebase, pusher, observability (Sentry), AppErrorBoundary
apps/api/src/                     Express 5 + Mongoose 8
  exercises/ex1-2-...  sprints/sprint-2-...  homework/hw1-...
  bonus/bonus1-idempotency, bonus2-data-layer (Prisma/PostgreSQL, rate limit), bonus4-hardening
  prisma/                         schema.prisma + migration SQL (PostgreSQL)
packages/mcp-audit-server/src/    MCP server v2 + ToolLoopAgent
  exercises/ex2-1-..., ex2-2-...  sprints/sprint-3-...  homework/hw2-...
  bonus/bonus3-mcp-http           MCP Streamable HTTP, Gemini, bảng review PR
.github/workflows/pr-review.yml   Bonus 3: review PR chỉ-đọc, fork không có bí mật
tests/e2e/                        Playwright
```

## Bắt đầu
```bash
cp .env.example .env     # điền giá trị thật vào .env (đã bị gitignore)
npm install
```

## Chạy kiểm tra
```bash
npm run typecheck && npm run lint && npm run test   # unit và integration (web, api, mcp)
npx playwright install chromium && npm run e2e        # e2e trên feed (#/) và tracker (#/tracker)
npm run dev -w @lab6/web                              # mở http://localhost:5173/ và /#/tracker?scenario=draw-breaks
```
Thiếu biến `VITE_*` thì web chạy chế độ demo với dữ liệu hư cấu (không gọi mạng). Man Dan FC chỉ là câu lạc bộ hư cấu.
Server MCP cho agent dev: `npm run start:dev-agent -w @lab6/mcp-audit-server` (stdio, log ra stderr).
Bản HTTP không trạng thái (`POST http://127.0.0.1:3333/mcp`): `npm run start:http -w @lab6/mcp-audit-server`; trình duyệt chỉ được gọi từ các origin nằm trong `MCP_ALLOWED_ORIGINS`, origin lạ nhận 403.
Đo LCP/INP/CLS trên bản build: `E2E_PREVIEW=1 npm run e2e -- perf-trace`. Thử hàng đợi offline bằng tay: mở `/#/offline-demo`.
Bảng review PR cục bộ (không cần khóa, chỉ quét bí mật): `npm run review:pr -w @lab6/mcp-audit-server -- . review.md`; có `GEMINI_API_KEY` trong môi trường thì thêm ghi chú của Gemini.

## Bonus 2: chạy migration PostgreSQL thật (đã chạy trên PostgreSQL 16 trong Docker)
Trong môi trường làm bài không có PostgreSQL và tải engine của Prisma bị chặn, nên các test chỉ đọc tệp; migration đã được chạy thật trên máy sinh viên bằng các lệnh dưới đây (cần một PostgreSQL, ví dụ Docker hoặc Neon; chuỗi kết nối chỉ nằm trong `.env`, không dán vào chat hay commit). Trên máy của bạn (cần một PostgreSQL, ví dụ Docker hoặc Neon; chuỗi kết nối chỉ nằm trong `.env`, không dán vào chat hay commit):
```bash
cd apps/api
set -a; source ../../.env; set +a        # nạp DATABASE_URL vào shell hiện tại
npx prisma validate                       # schema hợp lệ?
npx prisma migrate deploy                 # áp dụng prisma/migrations/20261226000000_init
npx prisma migrate status                 # phải báo "Database schema is up to date"
psql "$DATABASE_URL" -c '\d+ moderation_audit_log'                                       # chụp: chỉ mục (target_id, action_timestamp) và 2 trigger
psql "$DATABASE_URL" -c "INSERT INTO users(id,email,display_name) VALUES (gen_random_uuid(),'demo@example.test','Demo')"
psql "$DATABASE_URL" -c "INSERT INTO moderation_audit_log(actor_id,action,target_id) SELECT id,'hide_post','post-1' FROM users LIMIT 1"
psql "$DATABASE_URL" -c "UPDATE moderation_audit_log SET reason='x'"                      # chụp: phải lỗi "append-only"
```
Cần chụp màn hình: kết quả `migrate status`, `\d+ moderation_audit_log`, và lỗi của lệnh `UPDATE`. Muốn nối server vào PostgreSQL còn cần driver adapter của Prisma 7 (`@prisma/adapter-pg`), chưa được cài vì chưa hỏi bạn.

## Tuyến avatar (Multer) và change stream sang Pusher
- `POST /api/v2/users/me/avatar` (multipart, trường `avatar`, tối đa 2 MiB, JPEG/PNG/WebP): Multer >= 2.3.0 với `memoryStorage`, xác thực trước khi đọc thân, `fileFilter` đồng bộ lọc MIME, magic byte phải khớp MIME khai báo rồi mới ghi lên R2 ở `avatars/<uid>/<uuid>.<đuôi>`. Contract: `apps/api/src/exercises/ex1-2-multer-avatar/README.md`.
- Bật `POST_CHANGE_STREAM=1` (cùng 4 biến `PUSHER_*`, MongoDB dạng replica set, chỉ một phiên bản server) thì mỗi bài mới chèn vào MongoDB được đẩy ra kênh `posts`, sự kiện `inserted`. Contract: mục "Change stream" trong `apps/api/src/bonus/bonus2-data-layer/README.md`.

## Bonus 3: bật CI review PR (sinh viên tự làm trên GitHub)
1. Settings > Secrets and variables > Actions: tạo secret `GEMINI_API_KEY` (không bắt buộc; thiếu thì chỉ đăng bảng quét bí mật).
2. Settings > Branches: bật branch protection cho `main` (bắt buộc review của người, bắt buộc các check `preview-checks`, cấm đẩy thẳng, không cho tác tử merge).
3. Mở một PR để chụp tab Actions và bình luận bảng review.

## Links triển khai
- Web: (điền sau)
- API: (điền sau)
