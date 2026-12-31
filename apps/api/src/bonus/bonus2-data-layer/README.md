# Bonus Homework 2: Phân tầng dữ liệu (PostgreSQL + MongoDB + Redis tùy chọn)

## Hợp đồng (viết trước khi code)

**Phân vai**
- PostgreSQL (Prisma): dữ liệu có quan hệ và cần toàn vẹn: `users`, `roles`, `user_roles`, `moderation_audit_log`.
- MongoDB: bài đăng (đã có từ Sprint 2 và Bonus 1): chỉ mục `createdAt`, chống đúp bằng `clientRequestId`. Bài mới đẩy tới trình duyệt qua Pusher (change stream để làm sau, ngoài phạm vi test ở đây).
- Redis (tùy chọn): giới hạn tần suất. Theo lựa chọn của bạn học: chỉ có giao diện `RateLimitStore` và bản bộ nhớ, không cài client Redis.

**Lược đồ PostgreSQL** (`apps/api/prisma/schema.prisma` + migration SQL viết tay)
1. `users(id uuid PK, email unique, display_name, created_at)`.
2. `roles(id serial PK, name unique)`; `user_roles(user_id, role_id, assigned_at)` khóa chính ghép `(user_id, role_id)`, cả hai khóa ngoại đều có chỉ mục (khóa chính phủ `user_id`, thêm chỉ mục riêng cho `role_id`), xóa user thì xóa các dòng gán quyền.
3. `moderation_audit_log(id bigserial PK, actor_id FK users, action, target_id, reason null, action_timestamp)`:
   - Chỉ mục ghép `(target_id, action_timestamp)` cho truy vấn lịch sử của một đối tượng; chỉ mục cho `actor_id`.
   - Chỉ ghi thêm (append-only): trigger trong migration chặn `UPDATE` và `DELETE`; khóa ngoại `actor_id` là `ON DELETE RESTRICT` (không xóa user làm mất lịch sử).
4. Test kiểm tra tệp `schema.prisma` và `migration.sql` khớp nhau (cùng bảng, cùng cột chỉ mục, có trigger).

**Tầng truy cập dữ liệu** (không phụ thuộc client Prisma sinh ra, để test được bằng mock)
5. `SqlClient { execute(text, values), query(text, values) }`: câu SQL luôn dùng chỗ giữ `$1, $2, ...` và truyền giá trị riêng; không bao giờ nối chuỗi từ dữ liệu người dùng. `createPrismaSqlClient(prisma)` bọc `$executeRawUnsafe`/`$queryRawUnsafe` (vẫn tham số hóa vì giá trị truyền riêng).
6. `createAuditLogRepository(sql)` chỉ có `append(entry)` và `listForTarget(targetId, limit)`; **không có** `update`/`delete`. `append` kiểm tra đầu vào bằng Zod, chèn tham số hóa; `listForTarget` sắp xếp theo `action_timestamp DESC` (đi theo chỉ mục ghép) và giới hạn số dòng (tối đa 200).
7. `createUserRoleRepository(sql)`: `assignRole(userId, roleName)` (idempotent: `ON CONFLICT DO NOTHING`), `rolesOf(userId)`.

**Giới hạn tần suất cho `/api/v2/media/sign`**
8. `RateLimitStore { incr(key, ttlMs): Promise<number> }` có ngữ nghĩa nguyên tử của Redis `INCR` + `PEXPIRE` (đặt hạn khi khóa mới tạo). `createInMemoryRateLimitStore(now)` hết hạn theo đồng hồ truyền vào.
9. `createSlidingWindowLimiter({store, limit, windowMs, now})` dùng cửa sổ trượt (hai bộ đếm cửa sổ liền kề, trọng số theo phần cửa sổ đã trôi qua). `check(key)` trả `{allowed, remaining, retryAfterSeconds}`; từ chối khi ước lượng >= limit; `retryAfterSeconds >= 1`.
10. `rateLimit({limiter, keyOf})` là middleware: bị chặn thì trả 429 + `Retry-After`, `{error: 'rate_limited'}`; khóa theo `uid` đã xác thực nên mỗi người dùng có hạn mức riêng. Kho lỗi thì cho qua (fail-open) để sự cố Redis không làm sập việc đăng bài, và có test ghi nhận quyết định này.
11. `createMediaRouter`/`createV2App` nhận `rateLimiter` tùy chọn (đặt sau `requireAuth`, trước xử lý ký).
12. `DATABASE_URL` chỉ xuất hiện trong `.env.example` với giá trị rỗng.

## Không làm được trong môi trường này (ghi trung thực)
- (Đã xử lý) Migration đã chạy thật trên PostgreSQL 16 trong Docker: `prisma validate`, `migrate deploy`, `migrate status`, bảng có chỉ mục `(target_id, action_timestamp)` và trigger; `UPDATE` bị chặn. Ảnh chụp nằm trong báo cáo.
- Prisma 7 chạy qua driver adapter; adapter chưa được duyệt cài (`@prisma/adapter-pg`), nên chưa nối server vào Postgres thật. Lớp repository đã tách khỏi client để nối sau.
- Slide ghi "Redis INCR/EXPIRE nguyên tử": ở đây là mô phỏng trong bộ nhớ một tiến trình, không phải bảo đảm nguyên tử giữa nhiều tiến trình.

## Cách chạy test
```
npm run test -w @lab6/api -- src/bonus/bonus2-data-layer
```

## Change stream của MongoDB → Pusher (`postChangeStream.ts`, `pusherPublisher.ts`)

Slide 37 yêu cầu một listener `fullDocument` change stream đẩy bài mới ra kênh Pusher. Web đã nghe kênh `posts`, sự kiện `inserted` (`PostSchema` ở `apps/web`).

### Hợp đồng của `startPostChangeListener`

Tham số: `open(resumeAfter)` (mở một stream, có thể truyền resume token), `publish(payload)`, `cdnBaseUrl`, `onIssue(issue)`, và hai thứ có thể thay khi test: `sleep(ms, signal)` và `maxDelayMs`. Trả về `{ stop(): Promise<void> }`.

1. Chỉ xử lý sự kiện `operationType === 'insert'`. `update`, `replace`, `delete` và loại khác bị bỏ qua, không gọi `publish`.
2. Bài trong `fullDocument` đổi thành đúng hình dạng mà `GET /api/v2/posts` trả (`serializePost`): `_id` (chuỗi), `authorUid`, `username`, `caption`, `mediaUrl` = `cdnBaseUrl` (bỏ dấu `/` cuối) + `/` + `mediaKey`, `clientRequestId` (chỉ khi có), `createdAt` ISO. Web phải đọc được bằng chính `PostSchema` hiện có.
3. Tài liệu hỏng (thiếu trường, chuỗi rỗng, `createdAt` không hợp lệ, `clientRequestId` không phải UUID, không có `fullDocument`) bị bỏ, báo `onIssue({ code: 'invalid_document' })` kèm mã sự kiện, không kèm nội dung bài. Stream vẫn chạy tiếp.
4. `publish` ném lỗi: báo `onIssue({ code: 'publish_failed' })`, bỏ sự kiện đó (chấp nhận mất tối đa một lần, không gửi lặp), stream vẫn chạy tiếp.
5. Stream lỗi, stream kết thúc, hoặc `open` ném lỗi: báo `onIssue({ code: 'stream_error', name })`, chờ rồi mở lại bằng resume token của sự kiện cuối đã xử lý. Chờ 1s, 2s, 4s, ... tối đa 30s; về lại 1s sau khi nhận được một sự kiện. Lần mở đầu tiên không có resume token.
6. `onIssue` chỉ nhận mã lỗi và tên lỗi, không bao giờ nhận `message` của driver (có thể chứa chuỗi kết nối).
7. `stop()` đóng stream đang mở, hủy lần chờ đang diễn ra, không mở lại nữa, rồi trả về khi vòng lặp đã dừng. Gọi hai lần cũng được.

### Hợp đồng của `pusherPublisher.ts`

- `createPostPublisher(pusher)` trả hàm `publish(payload)` gọi đúng một lần `pusher.trigger('posts', 'inserted', payload)`; lỗi của Pusher được ném tiếp để listener báo.
- `readPusherConfig(env)` đọc `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`. Thiếu hoặc rỗng thì ném lỗi chỉ nêu **tên** biến, không nêu giá trị nào.

### Nối vào server (không có test, chỉ là keo)

`server.ts` chỉ chạy listener khi `POST_CHANGE_STREAM=1`. `PostModel.watch([{ $match: { operationType: 'insert' } }], { resumeAfter })` cần MongoDB dạng replica set (Atlas có sẵn). Dừng listener khi nhận `SIGTERM`/`SIGINT`.

### Giới hạn đã biết

- Resume token chỉ nằm trong bộ nhớ: nếu tiến trình khởi động lại thì bài chèn trong lúc tắt không được đẩy ra (vẫn có trong `GET /api/v2/posts`).
- Chạy listener trên đúng một phiên bản server. Hai phiên bản sẽ đẩy mỗi bài hai lần.
- Giao hàng tối đa một lần (xem mục 4).
