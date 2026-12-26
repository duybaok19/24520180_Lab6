# Bonus Homework 3: MCP qua Streamable HTTP, Gemini và CI đa tác tử

## Hợp đồng (viết trước khi code)

**A. Máy chủ MCP Streamable HTTP không trạng thái (`POST /mcp`)** (`mcpHttp.ts`, `mcpNodeServer.ts`)
1. `createMcpHttpHandler({createServer, allowedOrigins, allowedHosts?, maxBodyBytes?})` trả `{fetch, close}` (kiểu web-standard `Request -> Response`), dùng `createMcpHandler` của SDK ở chế độ không trạng thái: mỗi yêu cầu một phiên bản máy chủ mới, không lưu phiên.
2. Thứ tự kiểm tra, mỗi bước từ chối thì dừng:
   - Đường dẫn khác `/mcp` -> 404.
   - Có header `Origin` mà không nằm trong `allowedOrigins` -> **403** `{error: 'origin_not_allowed'}`. Không có `Origin` (client không phải trình duyệt) vẫn được qua; danh sách rỗng nghĩa là mọi yêu cầu từ trình duyệt đều bị chặn.
   - `Host` không nằm trong `allowedHosts` (mặc định `localhost`, `127.0.0.1`, `[::1]` kèm cổng) -> 403 (chống DNS rebinding).
   - Phương thức khác `POST` -> 405 kèm `Allow: POST` (không có phiên GET/DELETE).
   - `Content-Type` không phải `application/json` -> 415.
   - Thân vượt `maxBodyBytes` (mặc định 64 KiB) -> 413; thân không phải JSON-RPC hợp lệ -> 400.
   - `MCP-Protocol-Version` có mà không được hỗ trợ -> 400 (SDK từ chối); không có header thì chấp nhận (tương thích ngược theo đặc tả).
   - `Mcp-Method` có mà khác `method` trong thân -> 400.
3. Hợp lệ thì chuyển cho SDK và trả đúng phản hồi của SDK (`initialize`, `tools/list`, `tools/call` đều chạy qua HTTP).
4. `startMcpHttpServer({port, host, ...})` (Node `http`) chỉ lắng nghe `127.0.0.1` mặc định; danh sách Origin đọc từ biến môi trường `MCP_ALLOWED_ORIGINS` (cách nhau bằng dấu phẩy, mặc định rỗng).

**B. Gemini qua `@google/genai` (Interactions API, công cụ khai báo bằng snake_case)** (`geminiAgent.ts`)
5. `toGeminiTools(mcpTools)` đổi danh sách tool MCP thành khai báo hàm của Gemini: tên tool và các khóa tham số đều là snake_case; tên không hợp lệ bị loại, schema được làm phẳng (không `$schema`, không `additionalProperties`).
6. `createGeminiReviewer({client, model})` nhận một `GeminiLike` (giao diện nhỏ bọc `@google/genai`) để test bằng mock; vòng lặp: gọi mô hình, nếu có `function_call` thì gọi tool MCP tương ứng qua một `callTool` được tiêm vào, trả kết quả cho mô hình, tối đa 5 vòng, kết thúc khi có văn bản. Chỉ tool chỉ-đọc được phép gọi.
7. `createGeminiClient(apiKey)` là mỏng (glue) bọc `@google/genai`; khóa chỉ đọc từ `GEMINI_API_KEY` trong môi trường máy chủ, không bao giờ vào mã, log hay thông báo lỗi.

**C. Bảng nhận xét PR bằng Markdown** (`reviewTable.ts`)
8. `renderReviewTable(findings)` tạo bảng `| Mức | Quy tắc | Tệp | Dòng | Gợi ý |`, sắp theo mức độ (cao -> thấp), escape ký tự `|` và xuống dòng trong ô, giới hạn độ dài ô; luôn kết thúc bằng mục "Cần người duyệt xác nhận" (human sign-off bắt buộc), kể cả khi không có phát hiện nào. Không bao giờ có chữ nào nói rằng tác tử đã/sẽ merge hoặc approve.

**D. Quy trình CI** (`.github/workflows/pr-review.yml`)
9. Kích hoạt bằng `pull_request` (không phải `pull_request_target`), `permissions: contents: read` và `pull-requests: write` chỉ ở job đăng bình luận, `persist-credentials: false`.
10. Bí mật (`GEMINI_API_KEY`) chỉ dùng khi PR cùng kho (`github.event.pull_request.head.repo.full_name == github.repository`); với PR từ fork thì bước dùng Gemini bị bỏ qua và chỉ chạy kiểm tra không cần bí mật.
11. Không có bước merge/approve tự động; bình luận nêu rõ cần người duyệt; ghi nhận cần bật branch protection (yêu cầu review của người, các check bắt buộc) ở Settings.
12. Có bước dựng bản xem trước, chạy Playwright (chụp aria snapshot, đo LCP/INP) và tải artifact lên.
13. Test đọc tệp YAML và kiểm tra các điều kiện 9-12 (không thể chạy Actions thật ở đây).

## Không làm được trong môi trường này (ghi trung thực)
- Không gọi Gemini thật (không có khóa, và không được phép nhận khóa trong chat): chỉ test bằng mock; bạn tự chạy thật bằng khóa trong `.env` cục bộ.
- Không chạy được GitHub Actions thật; workflow được kiểm tra bằng test đọc YAML và bạn xác nhận khi đẩy lên GitHub (chụp tab Actions).
- Mcp-Method là header của bản đặc tả mới; SDK 2.6 chỉ kiểm tra nó ở chế độ phong bì mới nên cổng của chúng ta tự kiểm tra thêm cho yêu cầu kiểu cũ.

## Cách chạy test
```
npm run test -w @lab6/mcp-audit-server -- src/bonus/bonus3-mcp-http
```
