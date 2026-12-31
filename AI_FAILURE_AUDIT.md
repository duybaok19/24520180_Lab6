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
| 9 | Sprint 1 | `new FormData(form)` trong jsdom trả `File` rỗng, form báo lỗi sai | Test đỏ khi chạy thật | `644c472`, `290c0a1` |
| 10 | Sprint 2 | `z.base64().max(44)` cho phép 33 byte, vượt giới hạn 32 byte | Phá thử, test biên | `bbdae58`, `c25bd12` |
| 11 | Sprint 2 | Vitest không kiểm tra kiểu: `SignInput` bắt buộc `head` mà test vẫn xanh | `npm run typecheck` | `fd5839f` |
| 12 | Sprint 2 | Lỗi body-parser (400/413) bị middleware đổi thành 500 | Test supertest | `0472b33`, `a73423e` |
| 13 | Sprint 2, HW2 | Test yếu: mutant sống sót (hằng số content type, gộp hunk, khóa có dấu nháy, đường dẫn ra ngoài root toàn dùng tệp không tồn tại) | Phá thử | `8dedd90`, `919199d`, `236ab3f`, `fbce318` |
| 14 | Sprint 3 | Slide dùng `page.accessibility.snapshot()` đã bị gỡ khỏi Playwright | Đối chiếu `node_modules` | `26bab00` |
| 15 | Sprint 3 | `*.log` trong `.gitignore` khiến 101 log bằng chứng chưa từng được commit | `git ls-files` | `b93f3c8` |
| 16 | Sprint 1, HW3 | Thẻ story: tên trợ năng thiếu chữ "Đã xác minh", chữ dính liền, nút cao 21px (test đơn vị vẫn xanh) | Lighthouse thật | `d580df2`, `9951049`, `556115d`, `d155284` |
| 17 | HW3 | Slide đo CLS bằng đơn vị `millisecond`; typings Sentry v11 không còn `sendDefaultPii` | Đọc typings, `typecheck` | `7d12723` |
| 18 | HW3 | Bảng xếp hạng: test hiệu số bàn thắng không phân biệt được với số bàn thắng; guard dư thừa | Phá thử | `3946a18` |
| 19 | Bonus 1 | Script phá thử báo "13/13 sống sót" vì parse sai mã màu; ca thật còn sống (`pendingIds`) lộ ra thiếu test | Chạy tay một đột biến để kiểm chính công cụ | `6f71cac` |
| 20 | Bonus 1 | Playwright `setOffline` không chặn request đã mock nên test đỏ sai lý do; `remove()` sống sót | Phá thử e2e | `d942b59`, `a369c67` |
| 21 | Bonus 1 | Test AI viết: hai test trùng tên, tham số `send` bỏ quên | `typecheck`, đọc lỗi test đỏ | `58ddcde` |
| 22 | Bonus 2 | `npm install` kéo CLI Prisma 8 lệch client 7 | `npm ls prisma` | `8403f90` |
| 23 | Bonus 2 | Migration chưa từng chạy trên PostgreSQL thật nhưng test đọc văn bản dễ gây cảm giác đã đúng | Đối chiếu việc chạy được và không chạy được | ghi [~] |
| 24 | Bonus 3 | SDK MCP không kiểm tra `Mcp-Method` với yêu cầu kiểu cũ | Chạy thử trực tiếp bộ xử lý | `1117be4` |
| 25 | Bonus 3 | Văn bản mô hình/PR đăng lên PR có thể chứa `@mention`, HTML, liên kết | Thiết kế phòng thủ + phá thử | `e37be03`, `cf82ae3` |
| 26 | Multer | Slide ghi dùng `fileFilter` với mảng magic byte, nhưng `fileFilter` của Multer chỉ thấy tên và MIME khai báo, không thấy byte nội dung | Đọc contract Multer + test: PNG khai báo nhưng thân `MZ` vẫn qua `fileFilter` | `3bf85ab` |
| 27 | Multer, change stream | Script phá thử báo "caught" vì tệp test của chính AI không biên dịch được (ký tự xuống dòng nằm giữa chuỗi), không phải vì test bắt được lỗi | `typecheck` đỏ và đối chiếu: mutant "clientRequestId always sent" vừa sống sót vừa "caught" ở hai lần chạy | `fbb3417` |
| 28 | Multer | Test "tệp 2 MiB không token phải là 401" xanh trên Linux nhưng đỏ trên macOS với `ECONNRESET`: server trả lời sớm khi thân chưa đọc hết | Chạy test trên máy sinh viên (macOS) | `c3aad3c` |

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

### 9. `new FormData(form)` trong jsdom trả File rỗng
- **Ngày / Bài:** 2026-12-26, Sprint 1 (`EvidenceUploadForm`)
- **(1) Prompt:** hợp đồng Sprint 1 "form nhận ảnh và chú thích, gọi `onSubmit` với tệp đã chọn".
- **(2) Output sai:** code đầu đọc tệp bằng `new FormData(form)`; test chọn ảnh nhưng `onSubmit` nhận `File` rỗng.
- **(3) Nguyên nhân gốc:** jsdom dựng `FormData` từ form không giữ nội dung `File` đã gán bằng `userEvent.upload`. AI suy từ hành vi trình duyệt thật mà không thử trong môi trường test.
- **(4) Cách sửa đã kiểm chứng:** đọc thẳng `form.elements` và `input.files` (`290c0a1`, test đỏ ở `644c472`). Phá thử: quay lại `FormData` thì test đỏ.

### 10. Giới hạn 32 byte của `head` bị vượt
- **Ngày / Bài:** 2026-12-26, Sprint 2 (kiểm tra magic byte)
- **(1) Prompt:** hợp đồng Sprint 2 "client gửi tối đa 32 byte đầu tệp dạng base64".
- **(2) Output sai:** `head: z.base64().min(4).max(44)`. 44 ký tự base64 giải mã ra tới 33 byte nên chấp nhận 33 byte.
- **(3) Nguyên nhân gốc:** AI đếm độ dài chuỗi thay vì độ dài sau giải mã, và chưa có test ở biên 32/33 byte.
- **(4) Cách sửa đã kiểm chứng:** thêm test biên 32 và 33 byte (`bbdae58`) và `.refine` kiểm tra độ dài sau giải mã (`c25bd12`). Hạn chế còn lại: máy khách độc hại có thể gửi `head` giả, nên đây là lớp kiểm tra kèm theo giới hạn kích thước và URL ký ngắn hạn, không thay thế quét phía bucket.

### 11. Vitest xanh nhưng `typecheck` đỏ
- **Ngày / Bài:** 2026-12-26, Sprint 2 (`presign.ts`)
- **(1) Prompt:** thêm `head` vào `SignRequest`.
- **(2) Output sai:** kiểu `SignInput` kế thừa `SignRequest` nên bắt buộc có `head`, trong khi bộ ký URL không cần `head`. Mọi test Vitest vẫn xanh.
- **(3) Nguyên nhân gốc:** Vitest chỉ xóa kiểu khi chạy, không kiểm tra kiểu.
- **(4) Cách sửa đã kiểm chứng:** `SignInput = Omit<SignRequest, 'head'> & { key }` (`fd5839f`). Bài học: luôn chạy `typecheck` cùng `test`.

### 12. Lỗi 400/413 của body-parser biến thành 500
- **Ngày / Bài:** 2026-12-26, Sprint 2 (middleware lỗi)
- **(1) Prompt:** hợp đồng "body quá lớn trả 413, JSON hỏng trả 400".
- **(2) Output sai:** `errorHandler` đổi mọi lỗi không phải `ZodError` thành 500.
- **(3) Nguyên nhân gốc:** lỗi từ `express.json()` mang `status` 4xx nhưng middleware không đọc.
- **(4) Cách sửa đã kiểm chứng:** giữ lại 4xx và trả `{ error: 'bad_request' }` (`a73423e`, test đỏ ở `0472b33`).

### 13. Mutant sống sót cho thấy test yếu (nhiều chỗ)
- **Ngày / Bài:** 2026-12-26, Sprint 2 và Homework 2, 3
- **(1) Prompt:** hợp đồng từng sub-task, kèm yêu cầu phá thử.
- **(2) Output sai:** (a) `uploadEvidence` cứng `image/png` mà mọi test dùng PNG; (b) `proposeA11yPatch` không có test gộp hai hunk gần nhau; (c) test chưa phủ dạng khóa có dấu nháy trong cây trợ năng; (d) `propose_a11y_patch` thay `resolveInside` bằng `join` mà test vẫn xanh vì các tệp "ngoài root" đều không tồn tại.
- **(3) Nguyên nhân gốc:** AI viết test cho đường chính, không hỏi "đột biến nào sẽ lọt qua".
- **(4) Cách sửa đã kiểm chứng:** thêm test JPEG (`8dedd90`), gộp hunk (`919199d`), khóa có dấu nháy (`236ab3f`), tệp có thật nằm ngoài root cho cả đường tương đối và tuyệt đối (`fbce318`). Mỗi trường hợp có log phá thử trong `docs/evidence`.

### 14. Slide dùng API Playwright đã bị gỡ
- **Ngày / Bài:** 2026-12-26, Sprint 3
- **(1) Prompt:** "chụp snapshot trợ năng bằng `page.accessibility.snapshot()`" (theo slide).
- **(2) Output sai:** hàm này không còn trong Playwright 1.66.
- **(3) Nguyên nhân gốc:** slide lấy từ tài liệu cũ. Tên khóa YAML có dấu `: ` còn cần viết dạng nháy đơn.
- **(4) Cách sửa đã kiểm chứng:** dùng `locator.ariaSnapshot()` và `toMatchAriaSnapshot` (`26bab00`), chạy được trên Chrome thật (`docs/evidence/s3-6-playwright-chrome.log`).

### 15. Log bằng chứng chưa từng được commit
- **Ngày / Bài:** 2026-12-26, Sprint 3 (kiểm tra lại bằng chứng)
- **(1) Prompt:** "kiểm tra bằng chứng đã đủ chưa".
- **(2) Output sai:** `.gitignore` có `*.log`, nên 101 log phá thử viết trước đó chưa hề vào git.
- **(3) Nguyên nhân gốc:** AI chỉ kiểm tra tệp tồn tại trên đĩa, không kiểm tra `git ls-files`.
- **(4) Cách sửa đã kiểm chứng:** `git add -f docs/evidence` sau khi quét không có bí mật hay đường dẫn thật (`b93f3c8`).

### 16. Lighthouse tìm ra lỗi trợ năng mà test đơn vị bỏ sót
- **Ngày / Bài:** 2026-12-26, Homework 3 (thẻ story của Sprint 1)
- **(1) Prompt:** hợp đồng `StoriesStrip`: "nút thật, có tên trợ năng".
- **(2) Output sai:** `aria-label` không có chữ "Đã xác minh" đang hiển thị (vi phạm WCAG 2.5.3), nhãn dính liền tiêu đề, nút cao 21px (WCAG 2.5.8). Điểm trợ năng 95 và 96, kèm kiểm tra `label-content-name-mismatch` và `target-size` đỏ.
- **(3) Nguyên nhân gốc:** test chỉ kiểm tra "có tên", không kiểm tra tên chứa đúng chữ hiển thị và không đo kích thước.
- **(4) Cách sửa đã kiểm chứng:** test đỏ trước (`d580df2`, `556115d`), rồi tên có nhãn, khoảng trắng và `minHeight: 32px` (`9951049`, `d155284`) cộng test Playwright đo chiều cao (`54c14e1`). Lighthouse sau sửa: trợ năng 100 ở mọi route đã đo (`docs/evidence/h3-7-lighthouse-local.log`, bản build cục bộ, chưa phải URL triển khai).

### 17. Slide Sentry sai đơn vị CLS, typings không có `sendDefaultPii`
- **Ngày / Bài:** 2026-12-26, Homework 3
- **(1) Prompt:** "ghi LCP, INP, CLS bằng `Sentry.setMeasurement(name, value, 'millisecond')`" (theo slide).
- **(2) Output sai:** CLS là điểm số không đơn vị nên không thể là mili giây. AI cũng thêm `sendDefaultPii: false` mà `@sentry/react` v11 không còn tùy chọn này.
- **(3) Nguyên nhân gốc:** sao chép slide mà không đối chiếu quy ước của từng chỉ số và typings thật.
- **(4) Cách sửa đã kiểm chứng:** CLS dùng đơn vị `none`, các chỉ số còn lại `millisecond`, test riêng cho CLS; `typecheck` bắt `sendDefaultPii` nên đã bỏ (`7d12723`).

### 18. Test bảng xếp hạng không phân biệt hiệu số và bàn thắng
- **Ngày / Bài:** 2026-12-26, Homework 3
- **(1) Prompt:** hợp đồng `buildTable`: xếp theo điểm, hiệu số, bàn thắng, tên.
- **(2) Output sai:** xóa bước so sánh hiệu số mà test vẫn xanh vì dữ liệu mẫu có cùng thứ tự theo cả hai tiêu chí. Ngoài ra guard `length < 2` trong `relegationGap` là mã chết (đột biến tương đương).
- **(3) Nguyên nhân gốc:** dữ liệu test không tách được hai tiêu chí.
- **(4) Cách sửa đã kiểm chứng:** đội A ghi nhiều bàn hơn nhưng hiệu số kém hơn, nên bỏ hiệu số là test đỏ; guard dư thừa bị xóa (`3946a18`).

### 19. Script phá thử báo "mọi đột biến đều sống sót" vì chính script sai
- **Ngày / Bài:** 2026-12-26, Bonus 1
- **(1) Prompt:** "chạy 13 đột biến cho `useLiveFeed`, `FeedApp`, `EvidencePostCard` và báo bắt hay sống".
- **(2) Output sai:** log ghi 13/13 SỐNG SÓT dù chạy tay một đột biến thì test đỏ.
- **(3) Nguyên nhân gốc:** script đọc 6 dòng cuối của Vitest, mã màu ANSI chen giữa chữ nên không khớp "failed".
- **(4) Cách sửa đã kiểm chứng:** bỏ mã màu bằng `sed`, chỉ lấy dòng `Tests`, và luôn thử trước một đột biến chắc chắn đỏ để biết công cụ đo đúng. Kết quả đúng: 12/13 bị bắt, ca còn lại (`pendingIds` không được nhả) lộ ra thiếu test và được bổ sung (`6f71cac`).

### 20. Playwright `setOffline` không chặn request đã được mock
- **Ngày / Bài:** 2026-12-26, Bonus 1 (e2e hàng đợi offline)
- **(1) Prompt:** "tắt mạng bằng `context.setOffline(true)`, gửi ảnh, kỳ vọng thẻ Chờ đồng bộ".
- **(2) Output sai:** bài gửi vẫn thành công khi đang "offline", tức test đỏ vì sai lý do.
- **(3) Nguyên nhân gốc:** các route dùng `route.fulfill` trả lời trước tầng mạng nên cờ offline không có tác dụng.
- **(4) Cách sửa đã kiểm chứng:** mock tự `route.abort('internetdisconnected')` khi cờ "mất mạng" bật (`d942b59`). Phá thử: bỏ đọc `list()`, bỏ `remove()`, bỏ lắng nghe `online` đều làm e2e đỏ (`docs/evidence/b1-6-e2e-mutation.log`). Lần đầu `remove()` còn sống sót, nên thêm kiểm tra đọc thẳng IndexedDB (hàng đợi phải về 0) (`a369c67`).

### 21. Test do AI viết có tên trùng và tham số `send` bị bỏ quên
- **Ngày / Bài:** 2026-12-26, Bonus 1 (`FeedApp.test.tsx`)
- **(1) Prompt:** viết test đỏ cho kịch bản offline của `FeedApp`.
- **(2) Output sai:** hai test cùng tên "replays the queued upload...", test đầu thực ra kiểm tra việc lưu hàng đợi; một test truyền `send` giả khác với `send` được kiểm tra, và `typecheck` báo biến không dùng.
- **(3) Nguyên nhân gốc:** sao chép khối test rồi sửa dở; test đỏ nhưng một phần đỏ vì lỗi của bài test chứ không vì thiếu tính năng.
- **(4) Cách sửa đã kiểm chứng:** đổi tên test đầu, truyền đúng `send` và chạy lại `typecheck` cùng `test` (`58ddcde`). Bài học: khi test đỏ phải đọc thông báo lỗi để biết đỏ do code hay do test.

### 22. `npm install` kéo CLI Prisma 8 lệch với client 7
- **Ngày / Bài:** 2026-12-26, Bonus 2
- **(1) Prompt:** "cài `prisma` và `@prisma/client`".
- **(2) Output sai:** `prisma` được cài phiên bản 8.0.1, còn `@prisma/client` mới nhất chỉ là 7.10.1.
- **(3) Nguyên nhân gốc:** `latest` của hai gói không cùng dòng phiên bản; AI chấp nhận kết quả mặc định.
- **(4) Cách sửa đã kiểm chứng:** ghim `prisma` ở `^7.10.1` làm devDependency của `apps/api` (`8403f90`), kiểm tra `npm ls prisma`. Lưu ý Prisma 7 chạy qua driver adapter (`@prisma/adapter-pg`) chưa được duyệt cài nên server chưa nối PostgreSQL thật.

### 23. Không kiểm chứng được migration nhưng dễ bị coi là "đã kiểm chứng"
- **Ngày / Bài:** 2026-12-26, Bonus 2
- **(1) Prompt:** "kiểm tra schema và migration PostgreSQL".
- **(2) Output sai (nguy cơ):** `prisma validate` không chạy được vì mạng chặn `binaries.prisma.sh`, trong khi các test bảo vệ đều xanh và dễ gây cảm giác schema đã đúng.
- **(3) Nguyên nhân gốc:** test chỉ đọc văn bản tệp `schema.prisma` và `migration.sql`, không có PostgreSQL thật thực thi chúng.
- **(4) Cách xử lý:** ghi rõ [~] trong `TASK_DECOMPOSITION.md`, mô tả lệnh `prisma validate`, `prisma migrate` và truy vấn kiểm tra trigger trong `README.md` để sinh viên chạy và chụp màn hình. 15/15 đột biến của test bảo vệ đều bị bắt (`docs/evidence/b2-3-mutation.log`) nhưng đây chưa phải bằng chứng chạy thật.

### 24. SDK MCP không kiểm tra `Mcp-Method` với yêu cầu kiểu cũ
- **Ngày / Bài:** 2026-12-26, Bonus 3
- **(1) Prompt:** "kiểm tra `MCP-Protocol-Version` và `Mcp-Method` ở `POST /mcp`".
- **(2) Output sai (nguy cơ):** coi như `createMcpHandler` đã kiểm tra cả hai. Chạy thử trực tiếp thì header `Mcp-Method: tools/call` với thân `tools/list` vẫn được trả 200.
- **(3) Nguyên nhân gốc:** SDK 2.6 chỉ đối chiếu `Mcp-Method` ở chế độ phong bì mới.
- **(4) Cách sửa đã kiểm chứng:** cổng tự đối chiếu và trả 400 (`1117be4`); phá thử 22/22 bị bắt (`docs/evidence/b3-1-mutation.log`). Ở bước phá thử còn phát hiện hai đoạn mã thừa (`Array.isArray`, `Math.max(1, ...)`) và đã bỏ đi thay vì giữ.

### 25. Nội dung do mô hình sinh ra là dữ liệu không tin cậy khi đăng lên PR
- **Ngày / Bài:** 2026-12-26, Bonus 3 (bảng review PR)
- **(1) Prompt:** "đăng bảng nhận xét tự động lên pull request".
- **(2) Output sai (nguy cơ):** văn bản của mô hình hoặc của PR có thể chứa `@tên` (gửi thông báo cho người khác), thẻ HTML, liên kết Markdown, ký tự `|` phá bảng hoặc dòng `# Heading`.
- **(3) Nguyên nhân gốc:** coi lời của mô hình là đáng tin vì "do chính ta gọi".
- **(4) Cách sửa đã kiểm chứng:** thoát `& < > | [ ]` và chèn ký tự độ rộng 0 sau `@`, ghi chú đặt trong khối trích dẫn, giới hạn độ dài, và dòng "Cần người duyệt xác nhận" luôn nằm cuối, không có chữ nào nói rằng đã duyệt hay đã gộp (`e37be03`, `cf82ae3`). Phá thử 33/33 bị bắt sau khi bổ sung hai lần (`docs/evidence/b3-4-mutation.log`, `b3-5-mutation.log`).

### 26. `fileFilter` của Multer không thấy nội dung tệp
- **Ngày / Bài:** 2026-12-29, Ex 1.2 (tuyến avatar Multer)
- **(1) Prompt:** "Multer >= 2.3.0, `fileFilter` đồng bộ, kiểm tra magic byte, giới hạn 2 MiB" (theo slide Ex 1.2).
- **(2) Output sai (nguy cơ):** đặt kiểm tra magic byte trong `fileFilter` như slide gợi ý. Nhưng `fileFilter` chạy trước khi nhận byte, chỉ có tên trường, tên tệp và MIME do client khai. Một tệp `MZ...` khai là `image/png` sẽ qua bộ lọc.
- **(3) Nguyên nhân gốc:** slide gộp hai lớp khác nhau (lọc theo siêu dữ liệu và kiểm tra nội dung) vào một chỗ.
- **(4) Cách sửa đã kiểm chứng:** `fileFilter` đồng bộ chỉ lọc MIME; sau khi Multer đã đưa tệp vào bộ nhớ (`memoryStorage`) mới `sniffImageType` và so với MIME khai báo, rồi mới gọi `sink.save`. Test "executable claims to be PNG" và đột biến "magic byte check removed" / "sink called before the checks" đều đỏ (`docs/evidence/m1-mutation.log`, 35 bị bắt, 3 còn sống là các lớp chặn chồng nhau đã giải thích trong log).

### 27. Kết quả phá thử "caught" vì test hỏng, không phải vì test mạnh
- **Ngày / Bài:** 2026-12-30, change stream sang Pusher
- **(1) Prompt:** "thêm test cho đột biến còn sống" (AI tự viết lại tệp test bằng script).
- **(2) Output sai:** chuỗi `' key1\n'` trong script sinh ra ký tự xuống dòng thật nên tệp test không biên dịch. Mọi đột biến bị tính "CAUGHT" vì cả tệp lỗi cú pháp. Cùng lúc, một test dùng tham số mặc định nên `insert('bad', undefined)` thực ra truyền tài liệu hợp lệ.
- **(3) Nguyên nhân gốc:** script phá thử chỉ xem mã thoát khác 0; không phân biệt test đỏ vì lỗi biên dịch với test đỏ vì khẳng định.
- **(4) Cách sửa đã kiểm chứng:** chạy `typecheck` ngay sau khi sửa test, sửa chuỗi, đổi `insert` dùng tham số rest để phân biệt "không truyền" với `undefined`, rồi chạy lại toàn bộ phá thử: 44/45 bị bắt, 1 sống sót là đột biến tương đương (`docs/evidence/m2-mutation.log`).

### 28. Test xanh trên Linux nhưng đỏ trên macOS vì server trả lời sớm
- **Ngày / Bài:** 2026-12-31, tuyến avatar Multer
- **(1) Prompt:** "xác thực phải chạy trước khi đọc thân yêu cầu" (AI viết test gửi tệp 2 MiB + 1 byte không kèm token và mong 401).
- **(2) Output sai:** test xanh trong môi trường Linux của AI, nhưng trên macOS của sinh viên báo `Error: write ECONNRESET`: server trả 401 khi client còn đang gửi thân lớn nên kết nối bị ngắt.
- **(3) Nguyên nhân gốc:** test phụ thuộc vào thời điểm đóng kết nối của hệ điều hành; AI chỉ chạy test ở một hệ điều hành.
- **(4) Cách sửa đã kiểm chứng:** chứng minh thứ tự bằng thân nhỏ mà Multer sẽ từ chối (sai MIME, sai tên trường, có thêm trường văn bản): cả ba phải trả 401 và sink không được gọi. Phá thử lại: "auth removed" và "auth runs after Multer" vẫn bị bắt (`docs/evidence/m1-mutation.log`, `c3aad3c`).

## Rủi ro còn mở (ghi lại cho trung thực)
- Mongoose 8 (đề yêu cầu) kéo `mongodb` driver có 2 cảnh báo mức critical trong `npm audit`; bản vá nằm ở Mongoose 9 (thay đổi lớn). Chưa nâng cấp, cần quyết định của người dùng.
- Bộ quét `check_env_leaks` chạy trên chính repo báo 8 kết quả, tất cả là dữ liệu giả trong test hoặc tài liệu (`docs/evidence/mcp-dogfood-findings.txt`): đây là báo động giả, không phải rò rỉ thật.
- `mongoPostsStore.ts` là lớp mỏng nối Mongoose, chưa có test tự động (cần MongoDB thật).
- Kiểm tra magic byte dựa vào `head` do client gửi; client độc hại có thể gửi giả. Chỉ là một lớp, cùng với giới hạn kích thước và URL ký ngắn hạn.
- Index `Post` giữ `createdAt: -1` (slide HW1 ghi `1`): đúng cho truy vấn "mới nhất trước".
- CI (build, test, Playwright) đã chạy xanh 3 lần trên GitHub Actions. Trong môi trường làm bài, trình duyệt tải về bị chặn nên e2e cục bộ dùng Google Chrome cài sẵn (`PW_CHANNEL=chrome`).
- Đã triển khai lên Vercel, Sentry nhận lỗi thật (`LAB6-1`), Lighthouse trên URL thật: Performance 100, Accessibility 100, Best Practices 96, SEO 91 (ảnh chụp nằm trong báo cáo Word). Trang chưa có meta description nên SEO 91.
- Ảnh mẫu dùng host hư cấu `cdn.example.com` nên Lighthouse báo `errors-in-console` (ảnh không tải được).
- Bonus 1: `mongoPostsStore.ts` (ánh xạ lỗi trùng khóa 11000 và `findByClientRequestId`) chưa có test tự động vì cần MongoDB thật. Khi thử lại sau khi PUT ảnh đã thành công, ảnh cũ trên kho thành tệp mồ côi (khóa mới được ký lại) và chấp nhận. Hàng đợi offline lưu ảnh trong IndexedDB của trình duyệt (riêng tư trên máy dùng chung, có hạn mức dung lượng).
- Bonus 2: migration đã chạy thật trên PostgreSQL 16 (Docker): `prisma validate`, `migrate deploy`, `migrate status` đều đạt, chỉ mục `(target_id, action_timestamp)` và trigger có mặt, `UPDATE` bị chặn bởi trigger append-only. Tuy vậy Prisma 7 cần driver adapter (`@prisma/adapter-pg`) chưa được duyệt cài nên server chưa nối PostgreSQL. Giới hạn tần suất chỉ đúng trong một tiến trình (kho bộ nhớ, không phải Redis), yêu cầu bị từ chối vẫn được đếm. Change stream MongoDB sang Pusher đã làm (xem dưới), Redis vẫn là kho trong bộ nhớ (slide ghi Redis là tùy chọn).
- Bonus 3: chưa gọi Gemini thật (tên mô hình mặc định `gemini-2.5-flash` có thể cần đổi; cấu trúc phản hồi của Interactions API được suy ra từ typings của `@google/genai` 3.12). `pr-review.yml` chưa chạy trên GitHub, các action ghim theo thẻ phiên bản chứ chưa ghim theo SHA, và branch protection do chủ kho bật. Cổng MCP HTTP chỉ chặn Origin/Host và chỉ nghe `127.0.0.1`, không phải xác thực: không mở ra mạng ngoài khi chưa có xác thực.
- Bonus 4: CSP/HSTS đặt cho API (trả JSON); CSP của trang web phải đặt ở nơi triển khai (header của host tĩnh), chưa làm. Độ tương phản và vùng chạm được đo trên các trang mẫu, không phải mọi màn hình.
- Tuyến avatar Multer: không quét mã độc, không giới hạn tần suất riêng cho tuyến; hợp đồng kiểm tra bằng test với S3 giả, chưa thử PUT thật lên R2.
- Change stream sang Pusher: listener có test đầy đủ với stream giả, nhưng lớp keo `mongoPostChangeStream.ts` và việc gọi Pusher thật chưa được chạy (cần MongoDB replica set và khóa Pusher). Resume token chỉ nằm trong bộ nhớ, giao hàng tối đa một lần, chỉ bật trên một phiên bản server (`POST_CHANGE_STREAM=1`).

## Quy tắc rút ra
1. Test xanh chưa đủ: luôn phá thử code (mutation) và xem test đỏ, nếu mutant sống thì test yếu.
2. Chạy `test`, `typecheck`, `lint` cùng nhau sau mỗi bước.
3. Đối chiếu tên API với `node_modules` thật thay vì tin slide hoặc trí nhớ của AI.
4. Cấu hình CI chỉ được gọi những gì repo đã cài.
5. Mọi tool đọc hệ thống tệp phải có test dùng tệp thật nằm ngoài vùng cho phép.
6. Test đơn vị không thay thế Lighthouse và trình duyệt thật: phải chạy cả hai.
7. Script phá thử phải phân biệt test đỏ vì lỗi biên dịch với test đỏ vì khẳng định; chạy `typecheck` sau mỗi lần sửa tệp test.
8. Slide có thể gộp hai lớp bảo vệ vào một chỗ (ví dụ magic byte trong `fileFilter`): đối chiếu với tài liệu thư viện.
7. Mỗi test phải có đột biến khiến nó đỏ; dữ liệu test phải tách được từng tiêu chí.
8. Kiểm tra bằng chứng bằng `git ls-files`, không chỉ bằng việc tệp có trên đĩa.
9. Khi công cụ phá thử báo kết quả bất thường (tất cả sống hoặc tất cả chết), kiểm tra chính công cụ bằng một ca đã biết trước khi kết luận về test.
10. Mọi nội dung do mô hình hoặc PR sinh ra đều là dữ liệu không tin cậy; thứ gì không chạy được thật ở đây phải ghi là chưa kiểm chứng.
