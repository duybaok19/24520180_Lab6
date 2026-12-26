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
  lib/                            firebase, pusher, observability (Sentry), AppErrorBoundary
apps/api/src/                     Express 5 + Mongoose 8
  exercises/ex1-2-...  sprints/sprint-2-...  homework/hw1-...
packages/mcp-audit-server/src/    MCP server v2 + ToolLoopAgent
  exercises/ex2-1-..., ex2-2-...  sprints/sprint-3-...  homework/hw2-...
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

## Links triển khai
- Web: (điền sau)
- API: (điền sau)
