# AI_FAILURE_AUDIT.md - Lab 6 (24520180)

Nhật ký các lỗi thật của AI gặp trong Lab 6 (15% điểm). Mỗi mục đủ 4 phần: prompt, output sai, nguyên nhân gốc, cách sửa đã kiểm chứng (commit hash).
Phần lớn lỗi dưới đây do chính AI viết code/test trong repo này và được tìm ra nhờ quy trình đỏ-xanh và phá thử (mutation check): cố ý làm hỏng code, test bắt buộc phải đỏ. Log chạy thật nằm ở `docs/evidence/`.

## Bảng tổng hợp

| # | Bài | Loại lỗi | Cách phát hiện | Commit sửa |
|---|-----|----------|----------------|------------|
| 1 | Ex 0.2 | `z.url()` chấp nhận `javascript:` (lỗ hổng XSS) | Phá thử, 2 test đỏ | `f2dc418`, `8530497` |
| 2 | Ex 0.2 | Test của AI vi phạm lint (`_name` không dùng) | `npm run lint` | `baf37b3` |
| 3 | Ex 0.2 | Test cảnh báo key React không bắt được lỗi thật | Phá thử: bỏ `key`, test vẫn xanh | `f937c81` |
| 4 | Ex 1.2 | Test kiểu sai và lint không hợp với Express error middleware | `typecheck`, `lint` | `40ba0de`, `a9e039f` |
| 5 | Ex 2.1 | Test regex `<button` quá yếu, không bắt tag `<buttonGroup>` | Phá thử, mutant sống sót | `613ee3a` |
| 6 | Ex 2.1 | Test chống path traversal chỉ thử tệp không tồn tại | Phá thử, mutant sống sót | `05c0050` |
| 7 | Ex 3.1 | `ci.yml` gọi Playwright khi chưa cài gói | Chạy lại đúng lệnh CI cục bộ | `e98e355` |
| 8 | Slide | Số liệu mâu thuẫn trong slide (15/20 bước, 120/300 giây, index `1`/`-1`) | Đọc kỹ và đối chiếu SDK thật | `agentPolicy.ts`, `presign.ts`, `postModel.ts` |

## Chi tiết

### 1. `z.url()` chấp nhận `javascript:`
- **Ngày / Bài:** 2026-12-19, Exercise 0.2 (schema bài viết)
- **(1) Prompt:** "bạn làm từ bước này đến hết exercise cho mình, với việc là làm từng commit như nãy giờ" (hợp đồng Ex 0.2 chỉ ghi `mediaUrl` là URL hợp lệ).
- **(2) Output sai:** `mediaUrl: z.url()` trong `post.ts`. Test ban đầu chỉ kiểm tra chuỗi rác như `not a url`, nên không thấy gì sai.
- **(3) Nguyên nhân gốc:** `z.url()` của Zod 4 chỉ kiểm tra có phải URL theo WHATWG, nên `javascript:alert(1)` và `data:` vẫn hợp lệ. Hợp đồng viết quá chung và AI không nghĩ tới việc URL này sẽ đi vào `<img src>`/liên kết.
- **(4) Cách sửa đã kiểm chứng:** hợp đồng sửa ở `f2dc418`, code `z.url({ protocol: /^https?$/ })` ở `8530497`. Phá thử: đổi lại thành `z.url()` thì 2 test ("script scheme", "http and https only") đỏ. Log: `docs/evidence/post-schema-mutation.log`.

### 2. Test của AI vi phạm lint
- **Ngày / Bài:** 2026-12-19, Exercise 0.2 (hook feed realtime)
- **(1) Prompt:** như mục 1.
- **(2) Output sai:** pusher giả có tham số `_name` không dùng, ESLint báo lỗi `no-unused-vars`.
- **(3) Nguyên nhân gốc:** AI chỉ chạy test mà quên chạy lint cùng lúc; tên tham số có `_` không được cấu hình bỏ qua ở web.
- **(4) Cách sửa:** `baf37b3` đổi sang ghi lại tên đã đăng ký (`subscribedNames.push(name)`), dùng luôn trong kiểm tra. Từ đó chạy `test`, `typecheck`, `lint` cùng nhau sau mỗi bước.

### 3. Test cảnh báo key không bắt được lỗi
- **Ngày / Bài:** 2026-12-19, Exercise 0.2 (danh sách bài viết)
- **(1) Prompt:** như mục 1.
- **(2) Output sai:** test "does not trigger React key warnings" chỉ bật `console.error` spy trong chính nó. Khi xóa `key={post._id}` khỏi code, test này vẫn XANH (chỉ test khác bị đỏ).
- **(3) Nguyên nhân gốc:** React chỉ in cảnh báo thiếu key một lần cho mỗi component, nên test đứng sau lấy mất cảnh báo của test trước. Test "an toàn" nhưng thật ra không kiểm tra được gì.
- **(4) Cách sửa:** `f937c81` theo dõi `console.error` bằng `beforeEach`/`afterEach` cho MỌI test. Phá thử lại: bỏ `key` thì 3 test đỏ. Log: `docs/evidence/postlist-mutation-nokey.log`.

### 4. Test sai kiểu và lint không hợp Express
- **Ngày / Bài:** 2026-12-19, Exercise 1.2
- **(1) Prompt:** "làm từng commit như nãy giờ" (đề: ZodError phải thành 400).
- **(2) Output sai:** test viết `thrower: () => Promise<never>` nên `tsc` báo `TS2322`; middleware lỗi `(err, req, res, _next)` bị ESLint báo `_next` không dùng.
- **(3) Nguyên nhân gốc:** AI giả định `parse()` luôn trả `never`; và quên rằng Express chỉ coi là error middleware khi hàm có đủ 4 tham số.
- **(4) Cách sửa:** `40ba0de` (đổi sang `Promise<unknown>`), `a9e039f` (cho phép tham số bắt đầu bằng `_`). 13 test xanh, typecheck và lint exit 0.

### 5. Test regex nút quá yếu
- **Ngày / Bài:** 2026-12-19, Exercise 2.1
- **(1) Prompt:** như mục 4.
- **(2) Output sai:** test "does not confuse other tags that start with button" dùng `<buttonGroup></buttonGroup>`; đổi regex thành `<button([^>]*)>` (khớp cả `<buttonGroup>`) test vẫn xanh.
- **(3) Nguyên nhân gốc:** thẻ đóng `</buttonGroup>` không khớp `</button>` nên regex sai vẫn không tìm được gì; test không thể phân biệt đúng và sai.
- **(4) Cách sửa:** `613ee3a` thêm ca `<buttonGroup></buttonGroup><button type="button">OK</button>`. Phá thử lại: 1 test đỏ. Log: `docs/evidence/mcp-wcag-mutations.log`.

### 6. Test path traversal thử với tệp không tồn tại
- **Ngày / Bài:** 2026-12-19, Exercise 2.1 (tool `audit_wcag_buttons`)
- **(1) Prompt:** như mục 4.
- **(2) Output sai:** test dùng `../secret.txt`, `/etc/passwd`; xóa toàn bộ kiểm tra "đường dẫn phải nằm trong root" mà 37 test vẫn xanh vì các tệp đó không tồn tại hoặc bị lỗi đọc nên cũng trả `isError`.
- **(3) Nguyên nhân gốc:** test không phân biệt "bị chặn" và "không đọc được". Đây là lỗi bảo mật nguy hiểm vì code sai sẽ rò tệp ngoài repo.
- **(4) Cách sửa:** `05c0050` tạo tệp thật `outside.html` ngoài root rồi thử `../`, đường dẫn tuyệt đối và `src/../..`. Phá thử lại: test đỏ. Log: `docs/evidence/mcp-server-mutations.log`.

### 7. CI gọi Playwright khi chưa cài
- **Ngày / Bài:** 2026-12-19, Exercise 3.1
- **(1) Prompt:** yêu cầu dựng khung repo ban đầu (đề có bước Playwright trong CI).
- **(2) Output sai:** `ci.yml` có `npx playwright install` và `npm run e2e` (`playwright test`), nhưng không workspace nào có `@playwright/test`, nên job sẽ đỏ vì lỗi cấu hình.
- **(3) Nguyên nhân gốc:** AI chép nguyên mẫu trong slide mà không kiểm tra phụ thuộc có tồn tại không; khi tạo khung chưa chạy CI thử.
- **(4) Cách sửa:** `e98e355` bỏ các bước Playwright cho tới Sprint 3 (khi có test e2e và gói). Chạy `npm run typecheck && npm run lint && npm run test` ở gốc repo: cả ba exit 0 (`docs/evidence/root-ci-local.log`). Đã kiểm chứng trên GitHub Actions thật: run #1 của commit `8ed4e90` xanh, 47 giây.

### 8. Số liệu mâu thuẫn trong slide và cách xử lý
- **Ngày / Bài:** 2026-12-19, Exercise 1.2 và 2.2
- **(1) Prompt:** "đọc full và kỹ hết mọi thức trong file cho mình".
- **(2) Output sai trong slide / mẫu:** Ex 2.2 ghi `isStepCount(20)` còn chỗ khác ghi 15; URL ký sẵn hạn ≤ 300 giây nhưng code mẫu 120 giây; index `{createdAt: -1}` khác với chữ `1`; kiểm tra 5MB chỉ ở body, không ràng buộc vào URL đã ký.
- **(3) Nguyên nhân gốc:** tài liệu ghép từ nhiều phiên bản; code mẫu không khớp lời giải thích. Riêng con số 20: khi bỏ `stopWhen`, SDK `ai` 7.1.15 tự dùng mặc định `isStepCount(20)` (cảnh báo thật của SDK khi phá thử: "The tool loop stopped because it reached the default stopWhen condition, isStepCount(20)"; test 15 bước đỏ với `expected length 15 but got 20`). Nên slide ghi 20 là mặc định của SDK, còn 15 là giới hạn dự án đặt ra.
- **(4) Cách sửa:** chọn giá trị chặt nhất và có test: 15 bước (`agentPolicy.test.ts`), 120 giây (`presign.test.ts`), index `-1` (`postModel.test.ts`), `ContentLength` + `ContentType` nằm trong chữ ký (`presign.test.ts`, phá thử đỏ). Tên API đã đối chiếu với `ai` 7.1.15 trong `node_modules`: `isStepCount` (và bí danh `stepCountIs`), `toolApproval`, `ToolLoopAgent` đều tồn tại; MCP v2 dùng `registerTool` với `z.object(...)`.

## Rủi ro còn mở (ghi lại cho trung thực)
- Mongoose 8 (đề yêu cầu) kéo `mongodb` driver có 2 cảnh báo mức critical trong `npm audit`; bản vá nằm ở Mongoose 9 (thay đổi lớn). Chưa nâng cấp, cần quyết định của người dùng.
- Bộ quét `check_env_leaks` chạy trên chính repo báo 8 kết quả, tất cả là dữ liệu giả trong test hoặc tài liệu (`docs/evidence/mcp-dogfood-findings.txt`): đây là báo động giả, không phải rò rỉ thật.
- Phần Sprint và Homework chưa làm.

## Quy tắc rút ra
1. Test xanh chưa đủ: luôn phá thử code (mutation) và xem test đỏ, nếu mutant sống thì test yếu.
2. Chạy `test`, `typecheck`, `lint` cùng nhau sau mỗi bước.
3. Đối chiếu tên API với `node_modules` thật thay vì tin slide hoặc trí nhớ của AI.
4. Cấu hình CI chỉ được gọi những gì repo đã cài.
5. Mọi tool đọc hệ thống tệp phải có test dùng tệp thật nằm ngoài vùng cho phép.
