# TASK_DECOMPOSITION.md - Lab 6

**Sinh viên:** Phan Lê Duy Bảo - MSSV 24520180

> **Quy tắc:** 1 prompt = 1 sub-task. Mỗi sub-task: Contract -> Fail Test -> Implement -> Refactor, mỗi bước 1 commit. Đính kèm `project-rules.md` và `AGENTS.md` vào mỗi prompt.

Cột "Commit" chép từ `git log --oneline`. `[x]` xong, `[~]` xong một phần (ghi chú trong dòng), `[ ]` chưa làm (chỉ còn các bước cần tài khoản ngoài như B3-6). Bonus Homework và capstone cuối slide không nằm trong phạm vi.

## Nền tảng (Exercise 0.1, 0.2)
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| E0-1 | Khởi tạo monorepo, Vite + React 19 + TS strict, `createRoot` | `1667100`, `8456940` | [x] |
| E0-2 | Module Firebase v10 modular + auth hook không đăng ký lại mỗi lần gõ | `a8b9b51`, `dbe1090` (hook; chưa nối module Firebase thật) | [~] |
| E0-3 | Form đăng nhập/đăng ký: `<dialog>`, `useId`, `onSubmit`, Zod | `7975086`, `3c4d79f`, `a9dae86`, `d409f1d` | [x] |
| E0-4 | Upload `FormData` có sẵn, `key={post._id}`, bỏ `console.log` trong JSX | `8d0a910`, `463d0a2`, `03c911d`, `074df29` | [x] |
| E0-5 | Hook Pusher delta: gộp theo `_id`, dọn `unbind_all` + `disconnect` | `06491be`, `e83bf12` | [x] |

## Sprint 1 - Evidence Feed
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| S1-1 | Kiểu `Post`, `PostProps`, `StoryProps` + `StorySchema` (Zod) | `9339eab`, `861505e` | [x] |
| S1-2 | `StoriesStrip` (nút thật, tên trợ năng chứa nhãn hiển thị, vùng chạm 32px) | `d72eac2`, `b5945ab`; sửa theo Lighthouse: `d580df2`, `9951049`, `556115d`, `d155284` | [x] |
| S1-3 | `EvidencePostCard` (Like/Verify `aria-pressed`, Share) + trạng thái đang đăng | `dd46e70`, `2a43ea6`, `c1208f8`, `e7adb86` | [x] |
| S1-4 | `PostStream` + `usePusherDelta` | `369f88f`, `fd18e26`, `eef0f7b`, `e6af4e5` | [x] |
| S1-5 | `EvidenceUploadForm` (vỏ, đọc `input.files`) | `644c472`, `290c0a1` | [x] |
| S1-6 | `FeedDemo` + `main.tsx` (dữ liệu hư cấu, chạy được không cần mạng) | `5a8f305`, `e8a663d` | [x] |

## Exercise 1.1, 1.2 và Sprint 2 - Upload ký sẵn
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| S2-1 | Model `Post` (Mongoose 8, `timestamps`, index `createdAt` -1) | `5f97f3f`, `6163751` | [x] |
| S2-2 | Middleware `verifyFirebaseToken` (401) | `5dd40d8`, `849ea7f`; xác thực Firebase thật nối ở `b68e319` | [x] |
| S2-3 | `POST /api/v2/media/sign` (Zod, MIME + 5MB, 400/401, URL hết hạn ngắn) | `8cf5c3b`, `d216439`, `b15c881`, `81b042b`, `12f3835`, `e93c04f` | [x] |
| S2-4 | Middleware đổi `ZodError` thành 400 | `84d936e`, `2cd6acf` | [x] |
| S2-5 | Magic-byte (`sniffImageType`, client gửi `head`, server trả 400 `content_mismatch`) + giới hạn 5MB; không dùng Multer (upload thẳng lên bucket) | `431e1e4`, `86556ea`, `bbdae58`, `c25bd12`, `fd5839f` | [x] |
| S2-6 | `POST /api/v2/posts` (uid lấy từ token, `mediaKey` phải nằm trong thư mục của chính mình) và `GET /api/v2/posts` | `86dabfc`, `fb8fa4d`, `8718d8e`, `0472b33`, `a73423e` | [x] |
| S2-7 | `uploadEvidence` + `putFileXhr` + `ImageUpload` có thanh tiến trình, nối `/media/sign` rồi PUT rồi `/posts` | `c5a39c8`..`f3df6a8`, `12e22a2`, `c6517cd`, `8ca001a`, `d4ab620` | [x] |

## Exercise 2.1, 2.2 và Sprint 3 - Agent cho dev
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| S3-1 | MCP server v2 khung (`registerTool`, stdio, log ra stderr) | `c88b357` | [x] |
| S3-2 | Tool `check_env_leaks` (+ `outputSchema`, `structuredContent`, `isError`) | `bc2d9f7`, `6bd63d6`, `8b4e213`, `2830277` | [x] |
| S3-3 | Tool `audit_wcag_buttons` | `10ed32b`, `b1f56b3` | [x] |
| S3-4 | `AGENTS.md` hoàn chỉnh | `acc7f75` | [x] |
| S3-5 | `ToolLoopAgent` có `stopWhen` + cổng duyệt | `43ee2d3`, `741315a`, `0b40472`, `754607d` | [x] |
| S3-6 | Playwright snapshot audit trên feed Sprint 1 (7 test, chạy Chrome thật) + bước CI | `26bab00`, `d2df3a4`, `7a0bde9` | [x] |

## Exercise 3.1, 3.2
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| E3-1 | CI `.github/workflows/ci.yml` chạy xanh | `e98e355` (CI mới chạy cục bộ, chưa chạy trên GitHub) | [~] |
| E3-2 | Ghi chú kỹ năng việc làm 2026 (nếu giáo viên yêu cầu) | `acc7f75` | [x] |

## Homework 1 - Media Social Platform
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| H1-1 | Reducer lạc quan `feedReducer` (received/pending/confirmed/failed) | `94b4206`, `adf9e4a` | [x] |
| H1-2 | `fetchPosts` có Zod và hủy được | `fd5347e`, `6567138` | [x] |
| H1-3 | `useLiveFeed` + `FeedApp` (thẻ chờ, hoàn tác khi lỗi) | `aaa78e1`, `c623429`, `4677ba8`, `4150c0b` | [x] |
| H1-4 | `readPublicConfig` (Zod trên 7 biến VITE_*) và `RealApp` (đăng nhập, tải bài, lỗi) | `22f4d1e`, `6c64592`, `ac99049`, `073b645` | [x] |
| H1-5 | Nối Firebase, Pusher thật trong `main.tsx`, có chế độ demo khi thiếu biến | `776d7c2` | [x] |
| H1-6 | Bộ dò nợ kỹ thuật cũ `findLegacyDebt` (GridFS, Heroku, `ReactDOM.render`...) + quét cả repo | `aa26ba8`, `c15213f`, `bc16da1` | [x] |

## Homework 2 - MCP Server 3 tool
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| H2-1 | `auditAriaSnapshot` (luật WCAG trên cây trợ năng Playwright) | `ec049ef`, `3432311`, `236ab3f` | [x] |
| H2-2 | `proposeA11yPatch` (div onClick thành button, diff unified) | `15d7c6d`, `919199d`, `b2e5610` | [x] |
| H2-3 | Server `createDevAgentServer` với `scan_env_secrets`, `audit_wcag_route` (chỉ localhost), `propose_a11y_patch` (dry run mặc định, `apply: true` mới ghi) | `625f97d`, `fbce318` | [x] |
| H2-4 | `createQaAgent`: `stopWhen` 15 bước, chỉ hai tool chỉ đọc chạy tự động, tool ghi và tool lạ cần duyệt | `839129b`, `87978e3` | [x] |
| H2-5 | `playwrightSnapshot` (đóng trình duyệt cả khi lỗi) + lối vào stdio + test tích hợp Chrome thật | `bd717a0`, `7588590`, `0a8b639`, `0ed8cb2` | [x] |

## Homework 3 - Tracker, CI/CD, Sentry
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| H3-1 | `currentLosingStreak`, `longestLosingStreak` + test biên (hòa ngắt chuỗi, sai thứ tự, rỗng) | `0976c65`, `1ad8200` | [x] |
| H3-2 | Bảng xếp hạng `buildTable` và `relegationGap` (đội áp chót, chênh điểm) | `7f7e4d0`, `3946a18` | [x] |
| H3-3 | `StreakTracker` trợ năng (vùng live, bảng có caption, `aria-current`) + dữ liệu mẫu + route `#/tracker` | `c76d823`, `c5d08a5`, `096c6f0`, `d2813f6`, `d77a375` | [x] |
| H3-4 | Playwright e2e các trường hợp biên của chuỗi thua (Chrome thật, có đột biến) | `a56cd51`, `54c14e1` | [x] |
| H3-5 | Sentry `initObservability`, Web Vitals (CLS không đơn vị), `AppErrorBoundary` | `eb48fb9`, `191ba14`, `6ae6442`, `7d12723` | [x] |
| H3-6 | CI chạy typecheck, lint, test, Playwright trên mỗi push/PR | `7a0bde9`; chưa chạy trên GitHub | [~] |
| H3-7 | Lighthouse: trợ năng 100 trên bản build cục bộ (chưa phải URL triển khai) | `c4bc9dc` | [~] |
| H3-8 | Triển khai trực tuyến, DSN Sentry thật, Lighthouse trên URL thật | Vercel `24520180-lab6-r6kn.vercel.app`, Sentry `LAB6-1`, Lighthouse 100/100/96/91 (sinh viên làm, ảnh trong báo cáo) | [x] |

## Bonus Homework 1 - Optimistic UI, idempotency, hàng đợi offline
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| B1-1 | API tạo bài idempotent: `clientRequestId`, chỉ mục duy nhất từng phần, trùng thì trả 200 bản đã lưu | `c162ca9`, `a27d95f`, `13823c0` | [x] |
| B1-2 | Web: `createClientRequestId`, lọc tiếng vọng Pusher, phân loại lỗi tải lên (thử lại hay bỏ) | `8ea1216`, `b57d61f` | [x] |
| B1-3 | Hàng đợi offline (`offlineQueue`, IndexedDB, flush khi sự kiện `online`) | `b63d057`, `47b8a05` | [x] |
| B1-4 | `useOptimistic` trong `useLiveFeed`, thẻ "Chờ đồng bộ", nối `FeedApp` và `RealApp` | `2e6eb15`, `58ddcde`, `6f71cac`, `ac570f9`, `fd0207d` | [x] |
| B1-5 | e2e IndexedDB thật: tắt mạng, huy hiệu, bật mạng tự gửi, còn sau khi tải lại, hàng đợi về 0 | `01d22e2`, `67797b1`, `d942b59`, `a369c67` | [x] |
| B1-6 | Mongo thật cho `findByClientRequestId` và ánh xạ lỗi 11000 (`mongoPostsStore.ts`) | chưa có test tự động (cần MongoDB thật) | [~] |

## Bonus Homework 2 - Phân tầng dữ liệu
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| B2-1 | Cài `prisma`, `@prisma/client` (đã hỏi và được duyệt) + hợp đồng | `8403f90` | [x] |
| B2-2 | Giới hạn tần suất cửa sổ trượt, kho `RateLimitStore` (bản bộ nhớ), middleware 429 + `Retry-After` | `bb741b5`, `eb7873f`, `15fedb7` | [x] |
| B2-3 | Gắn vào `/api/v2/media/sign` theo `uid`, sau `requireAuth` | `973b665`, `7cc0a76` | [x] |
| B2-4 | Schema Prisma + migration SQL viết tay (chỉ mục ghép `(target_id, action_timestamp)`, trigger append-only) + test bảo vệ | `5b568e6`, `537a76e`, `fe683dc` | [~] chưa chạy trên PostgreSQL thật |
| B2-5 | Tầng truy cập: `SqlClient` tham số hóa, `auditLogRepository` (chỉ append/đọc), `userRoleRepository` | `5f91361`, `c890dcc`, `e20e71c` | [x] test bằng mock |
| B2-6 | Chạy `prisma migrate` thật và chụp bảng/chỉ mục/trigger | PostgreSQL 16 trong Docker: `migrate deploy`, `migrate status`, `\d+`, `UPDATE` bị chặn (sinh viên làm, ảnh trong báo cáo) | [x] |
| B2-7 | Redis thật (INCR/EXPIRE) | không làm: slide ghi Redis là tùy chọn, dùng kho trong bộ nhớ | [ ] |
| B2-8 | Change stream MongoDB -> Pusher: contract, test đỏ, listener (chỉ insert, bỏ tài liệu hỏng, resume token, backoff), publisher, nối `server.ts` sau `POST_CHANGE_STREAM=1`, phá thử 44/45 | `e9e9c9b`, `941f814`, `1d6cdfc`, `fbb3417` | [x] |
| M-1 | Tuyến avatar Multer >= 2.3.0: `POST /api/v2/users/me/avatar`, auth trước Multer, `fileFilter` đồng bộ, 2 MiB, magic byte, sink S3, gắn vào `createV2App`/`server.ts`, phá thử 35 + 5 bị bắt | `09ed467`, `4df58b4`, `1740f97`, `3bf85ab`, `a142193`, `286f2f6`, `6d3af09` | [x] |

## Bonus Homework 3 - MCP qua HTTP, Gemini, CI đa tác tử
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| B3-1 | Cổng `POST /mcp` không trạng thái: Origin 403, Host, chỉ POST, kích thước, `MCP-Protocol-Version`, `Mcp-Method` | `bce3471`, `1117be4`, `e9c8505` | [x] |
| B3-2 | Bộ nối Node `http` chỉ bind `127.0.0.1`, `MCP_ALLOWED_ORIGINS`, script `start:http` | `5cabebe`, `5ccd32a`, `a9a9007` | [x] |
| B3-3 | `@google/genai`: khai báo tool snake_case chỉ-đọc, vòng gọi tool tối đa 5 lượt, client Interactions API | `27b16d7`, `98039eb`, `d121aff`, `ebe3025` | [~] chỉ test bằng mock, chưa gọi Gemini thật |
| B3-4 | Bảng review PR Markdown (thoát ký tự, luôn có dòng người duyệt xác nhận) + `runReview` | `945aa3c`, `e37be03`, `a77aa41`, `f79f641`, `cf82ae3`, `d2163e3` | [x] |
| B3-5 | `pr-review.yml` (chỉ `pull_request`, token chỉ-đọc, fork không có bí mật, không merge/approve), e2e LCP/INP/CLS, script `review:pr` | `81a53cf`, `03a1e40`, `cff277c` | [~] chưa chạy trên GitHub |
| B3-6 | Bật branch protection (bắt buộc review của người, check bắt buộc) và đặt `GEMINI_API_KEY` trong GitHub Secrets | sinh viên tự làm trên GitHub | [ ] |

## Bonus Homework 4 - Hardening và WCAG 2.2 AA
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| B4-1 | Magic-byte sniffing (đã làm ở Sprint 2) | `sniffImageType.ts` | [x] |
| B4-2 | CSP, HSTS preload, nosniff, CORS allowlist theo origin chính xác, gắn vào app | `892d8c2`, `5ad8a8a`, `1d7f46e`, `a7fda0a` | [x] |
| B4-3 | Tương phản >= 4.5:1 (giao diện tối), vùng chạm 44x44, vòng focus, gom token theo khung hình (`rAF` + `startTransition`) | `98d1d6a`, `a6dcf5a`, `a4dccd8`, `1d5a32f` | [x] |
| B4-4 | e2e: 44x44, vòng focus, không bẫy bàn phím, màu giao diện tối | `1d5a32f` | [x] |

Kiểm tra cuối (bản checkout sạch, `npm ci`): typecheck, lint, test (api 233, web 345, mcp 213 + 1 bỏ qua) và Playwright 28/28 trên Chrome, xem `docs/evidence/bonus-final-run.log` (`8944145`). Log phá thử của từng phần: `docs/evidence/b1-*`, `b2-*`, `b3-*`, `b4-*`.

