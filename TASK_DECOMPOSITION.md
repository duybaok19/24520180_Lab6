# TASK_DECOMPOSITION.md - Lab 6

**Sinh viên:** Phan Lê Duy Bảo - MSSV 24520180

> **Quy tắc:** 1 prompt = 1 sub-task. Mỗi sub-task: Contract -> Fail Test -> Implement -> Refactor, mỗi bước 1 commit. Đính kèm `project-rules.md` và `AGENTS.md` vào mỗi prompt.

Cột "Commit" chép từ `git log --oneline`. `[x]` xong, `[~]` xong một phần (ghi chú trong dòng), `[ ]` chưa làm (Sprint 1, S2-5..S2-7, S3-6 và các Homework chưa nằm trong phạm vi đã làm).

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
| S1-1 | Kiểu `Post`, `PostProps`, `StoryProps` + `PostSchema` (Zod) | | [ ] |
| S1-2 | `StoriesStrip` | | [ ] |
| S1-3 | `EvidencePostCard` (nút Like/Verify/Share, `aria-pressed`) | | [ ] |
| S1-4 | `PostStream` + `usePusherDelta` | | [ ] |
| S1-5 | `EvidenceUploadForm` (vỏ) | | [ ] |

## Exercise 1.1, 1.2 và Sprint 2 - Upload ký sẵn
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| S2-1 | Model `Post` (Mongoose 8, `timestamps`, index `createdAt` -1) | `5f97f3f`, `6163751` | [x] |
| S2-2 | Middleware `verifyFirebaseToken` (401) | `5dd40d8`, `849ea7f`; xác thực Firebase thật nối ở `b68e319` | [x] |
| S2-3 | `POST /api/v2/media/sign` (Zod, MIME + 5MB, 400/401, URL hết hạn ngắn) | `8cf5c3b`, `d216439`, `b15c881`, `81b042b`, `12f3835`, `e93c04f` | [x] |
| S2-4 | Middleware đổi `ZodError` thành 400 | `84d936e`, `2cd6acf` | [x] |
| S2-5 | Magic-byte + giới hạn kích thước (Multer >= 2.3.0 nếu dùng) | | [ ] |
| S2-6 | `POST /api/v2/posts` và `GET /api/v2/posts` | | [ ] |
| S2-7 | `ImageUpload` có thanh tiến trình, nối với `/media/sign` rồi `/posts` | | [ ] |

## Exercise 2.1, 2.2 và Sprint 3 - Agent cho dev
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| S3-1 | MCP server v2 khung (`registerTool`, stdio, log ra stderr) | `c88b357` | [x] |
| S3-2 | Tool `check_env_leaks` (+ `outputSchema`, `structuredContent`, `isError`) | `bc2d9f7`, `6bd63d6`, `8b4e213`, `2830277` | [x] |
| S3-3 | Tool `audit_wcag_buttons` | `10ed32b`, `b1f56b3` | [x] |
| S3-4 | `AGENTS.md` hoàn chỉnh | `acc7f75` | [x] |
| S3-5 | `ToolLoopAgent` có `stopWhen` + cổng duyệt | `43ee2d3`, `741315a`, `0b40472`, `754607d` | [x] |
| S3-6 | Playwright snapshot audit trên feed Sprint 1 | | [ ] |

## Exercise 3.1, 3.2
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| E3-1 | CI `.github/workflows/ci.yml` chạy xanh | `e98e355` (CI mới chạy cục bộ, chưa chạy trên GitHub) | [~] |
| E3-2 | Ghi chú kỹ năng việc làm 2026 (nếu giáo viên yêu cầu) | `acc7f75` | [x] |

## Homework 1 - Media Social Platform
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| H1-1 | | | [ ] |

## Homework 2 - MCP Server 3 tool
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| H2-1 | Tool `scan_env_secrets` (chỉ đọc) | | [ ] |
| H2-2 | Tool `audit_wcag_route` (Playwright, chỉ đọc) | | [ ] |
| H2-3 | Tool `propose_a11y_patch` (ghi, cần duyệt tay) | | [ ] |
| H2-4 | Agent controller `stopWhen` <= 15, `toolApproval` | | [ ] |

## Homework 3 - Tracker, CI/CD, Sentry
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| H3-1 | Logic đếm chuỗi thua + test biên | | [ ] |
| H3-2 | Bảng xếp hạng, vị trí áp chót | | [ ] |
| H3-3 | Sentry + Web Vitals | | [ ] |
| H3-4 | Deploy, Lighthouse >= 95 | | [ ] |
