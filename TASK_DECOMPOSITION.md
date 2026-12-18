# TASK_DECOMPOSITION.md - Lab 6

**Sinh viên:** Phan Lê Duy Bảo - MSSV 24520180

> **Quy tắc:** 1 prompt = 1 sub-task. Mỗi sub-task: Contract -> Fail Test -> Implement -> Refactor, mỗi bước 1 commit. Đính kèm `project-rules.md` và `AGENTS.md` vào mỗi prompt.

Cột "Commit" điền sau khi làm xong (chép từ `git log --oneline`).

## Nền tảng (Exercise 0.1, 0.2)
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| E0-1 | Khởi tạo monorepo, Vite + React 19 + TS strict, `createRoot` | | [ ] |
| E0-2 | Module Firebase v10 modular + auth hook không đăng ký lại mỗi lần gõ | | [ ] |
| E0-3 | Form đăng nhập/đăng ký: `<dialog>`, `useId`, `onSubmit`, Zod | | [ ] |
| E0-4 | Upload `FormData` có sẵn, `key={post._id}`, bỏ `console.log` trong JSX | | [ ] |
| E0-5 | Hook Pusher delta: gộp theo `_id`, dọn `unbind_all` + `disconnect` | | [ ] |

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
| S2-1 | Model `Post` (Mongoose 8, `timestamps`, index `createdAt` -1) | | [ ] |
| S2-2 | Middleware `verifyFirebaseToken` (401) | | [ ] |
| S2-3 | `POST /api/v2/media/sign` (Zod, MIME + 5MB, 400/401, URL hết hạn ngắn) | | [ ] |
| S2-4 | Middleware đổi `ZodError` thành 400 | | [ ] |
| S2-5 | Magic-byte + giới hạn kích thước (Multer >= 2.3.0 nếu dùng) | | [ ] |
| S2-6 | `POST /api/v2/posts` và `GET /api/v2/posts` | | [ ] |
| S2-7 | `ImageUpload` có thanh tiến trình, nối với `/media/sign` rồi `/posts` | | [ ] |

## Exercise 2.1, 2.2 và Sprint 3 - Agent cho dev
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| S3-1 | MCP server v2 khung (`registerTool`, stdio, log ra stderr) | | [ ] |
| S3-2 | Tool `check_env_leaks` (+ `outputSchema`, `structuredContent`, `isError`) | | [ ] |
| S3-3 | Tool `audit_wcag_buttons` | | [ ] |
| S3-4 | `AGENTS.md` hoàn chỉnh | | [ ] |
| S3-5 | `ToolLoopAgent` có `stopWhen` + cổng duyệt | | [ ] |
| S3-6 | Playwright snapshot audit trên feed Sprint 1 | | [ ] |

## Exercise 3.1, 3.2
| Task | Sub-task | Commit | Xong |
|---|---|---|---|
| E3-1 | CI `.github/workflows/ci.yml` chạy xanh | | [ ] |
| E3-2 | Ghi chú kỹ năng việc làm 2026 (nếu giáo viên yêu cầu) | | [ ] |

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
