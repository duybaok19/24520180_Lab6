# project-rules.md - Lab 6

Đính kèm file này (cùng AGENTS.md) vào MỌI prompt gửi cho AI.

1. **ATOMIC**: 1 prompt = 1 sub-task = 1 commit nhỏ. Thứ tự: Contract, Fail Test, Implement, Refactor.
2. **TEST-FIRST**: test phải đỏ vì đúng lý do (không phải lỗi import). Test mới phải được kiểm tra bằng cách phá code (mutation) rồi thấy đỏ.
3. **TYPESCRIPT STRICT**: không `any`, bật `strict`, `noUncheckedIndexedAccess`. Dữ liệu từ mạng đi qua Zod `safeParse` trước khi dùng.
4. **REACT 19**: `createRoot`, không `ReactDOM.render`. Key ổn định `key={item._id}`. Không `console.log` trong JSX.
5. **FORM**: `onSubmit` trên `<form>`, `<label htmlFor={useId()}>`, modal bằng `<dialog>`.
6. **A11Y**: nút là `<button>`, `aria-pressed`/`aria-label`, mục tiêu chạm tối thiểu 44px, tương phản 4.5:1, `:focus-visible` rõ ràng, Lighthouse accessibility từ 95.
7. **FETCH**: có `AbortController`, kiểm tra `response.ok`, xử lý 401/400/500.
8. **UPLOAD**: client xin URL ký (kèm Bearer token), tải thẳng lên kho, rồi chỉ gửi URL CDN cho server. Server ràng buộc `ContentType` và kích thước (ký kèm `ContentLength` hoặc giới hạn của bucket), URL hết hạn ngắn.
9. **EXPRESS 5**: handler `async` không cần try/catch; có middleware lỗi biến `ZodError` thành HTTP 400. Khai báo kiểu cho `req.user`.
10. **MONGOOSE 8**: `timestamps: true`, index `createdAt` giảm dần, không callback, không `useNewUrlParser`.
11. **REALTIME**: Pusher gộp theo `_id` (không refetch cả danh sách), dọn `unbind_all` + `unsubscribe` + `disconnect`.
12. **MCP**: `registerTool` với `inputSchema`/`outputSchema`, trả `structuredContent`, lỗi dự kiến trả `isError: true`, stdout chỉ JSON-RPC.
13. **AGENT**: `stopWhen` tối đa 15 bước, `toolApproval` cho tool ghi. Đối chiếu tên API với tài liệu hiện hành, không tin ví dụ trong slide.
14. **BÍ MẬT**: `.env` nằm trong `.gitignore`, chỉ commit `.env.example`. Không dán khóa vào chat hay vào AI khác. Biến `VITE_*` chỉ chứa giá trị công khai. Phạt 20 điểm nếu lộ.
15. **DEPENDENCY**: hỏi trước khi thêm package mới, và ghi vào AI_FAILURE_AUDIT.md nếu AI tự thêm.
16. **DỮ LIỆU**: chỉ dùng dữ liệu hư cấu.
17. **AUDIT**: mỗi lần AI sai phải ghi vào AI_FAILURE_AUDIT.md (4 phần: prompt, output sai, nguyên nhân, cách sửa kèm commit).
