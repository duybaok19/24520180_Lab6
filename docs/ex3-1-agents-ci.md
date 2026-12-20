# Exercise 3.1 - AGENTS.md và CI gates

## AGENTS.md
`AGENTS.md` ở gốc repo là quy tắc cho mọi AI agent: công nghệ được phép, lệnh chạy, quy trình Contract -> Test đỏ -> Code -> Phá thử, danh sách cấm (secret, `gridfs-stream`, MCP v1, `maxSteps`...) và giới hạn agent (`stopWhen` 15 bước, `toolApproval: 'user-approval'` cho tool ghi).
Các quy tắc được kiểm chứng bằng code, không chỉ là chữ:
- 15 bước: `packages/mcp-audit-server/src/exercises/ex2-2-agent-loop/agentPolicy.test.ts`.
- Mặc định từ chối với tool không khai báo chỉ đọc: cùng thư mục, `createDevAgent.test.ts` (mutating tool không chạy khi chưa duyệt hoặc bị từ chối).
- Không log ra stdout trong MCP stdio: `src/server.ts` chỉ dùng `console.error` (log chạy thật: `docs/evidence/mcp-stdio-smoke.log`, `mcp-stdio-stderr.log`).
- Không đọc `.env`: `collectFiles.test.ts` và `createAuditServer.test.ts`.

## CI (`.github/workflows/ci.yml`)
Chạy trên mỗi `push` và `pull_request`: `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test` (Node 22).
Bước Playwright đã được gỡ cho tới khi có `@playwright/test` và test e2e (xem mục 7 của `AI_FAILURE_AUDIT.md`).

## Kết quả chạy cục bộ bằng đúng các lệnh CI
- `typecheck`: exit 0 ở 3 workspace.
- `lint`: exit 0.
- `test`: web 84 test, api 31 test, mcp 45 test, tất cả xanh.
Log: `docs/evidence/root-ci-local.log`.
Trên GitHub Actions thật: workflow "Full-Stack CI Quality Pipeline" #1, commit `8ed4e90`, nhánh `main`, kết quả thành công (dấu xanh), chạy 47 giây (ảnh chụp tab Actions đính kèm trong báo cáo).

## Việc cần làm tay
- Tạo repo GitHub và push.
- Bật branch protection yêu cầu CI xanh (nếu giáo viên yêu cầu).
