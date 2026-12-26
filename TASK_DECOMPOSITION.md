# TASK_DECOMPOSITION.md - Lab 6

**Sinh viên:** Phan Lê Duy Bảo - MSSV 24520180

> **Quy tắc:** 1 prompt = 1 sub-task. Mỗi sub-task: Contract -> Fail Test -> Implement -> Refactor, mỗi bước 1 commit. Đính kèm `project-rules.md` và `AGENTS.md` vào mỗi prompt.

Cột "Commit" chép từ `git log --oneline`. `[x]` xong, `[~]` xong một phần (ghi chú trong dòng), `[ ]` chưa làm (chỉ còn H3-8: triển khai trực tuyến và các bước cần tài khoản ngoài do sinh viên làm). Bonus Homework và capstone cuối slide không nằm trong phạm vi.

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
| H3-8 | Triển khai trực tuyến, DSN Sentry thật, Lighthouse trên URL thật | sinh viên tự làm trên tài khoản của mình | [ ] |
