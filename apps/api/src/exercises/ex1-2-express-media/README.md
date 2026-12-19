# Exercise 1.1 và 1.2 - Presigned storage và Express 5 media API

Mục tiêu: thay GridFS bằng upload trực tiếp lên object storage bằng URL ký sẵn.
Server chỉ ký URL, không nhận file. Mọi thứ phụ thuộc bên ngoài (Firebase, S3/R2, MongoDB) được truyền vào bằng tham số nên test không cần mạng và không cần khóa thật.

## Contract

### 1. `signRequestSchema.ts`
- Body hợp lệ: `{ contentType, size }`.
- `contentType` chỉ nhận `image/jpeg`, `image/png`, `image/webp`.
- `size` là số nguyên, `1 <= size <= 5 * 1024 * 1024` (5 MB).
- Export `MAX_UPLOAD_BYTES`, `signRequestSchema`, kiểu `SignRequest`.

### 2. `requireAuth.ts`
- `requireAuth(verifyToken)` trả về middleware Express.
- Header `Authorization: Bearer <token>` thiếu hoặc sai dạng: trả `401`, không gọi `next`.
- `verifyToken(token)` ném lỗi: trả `401`.
- Thành công: gắn `res.locals.uid` rồi gọi `next()`.
- Body lỗi luôn có dạng `{ "error": "<mã>" }`, không lộ chi tiết nội bộ.

### 3. `errorHandler.ts`
- `ZodError` thành `400` với `{ "error": "validation_failed", "issues": [...] }`.
- Lỗi khác thành `500` với `{ "error": "internal_error" }`, không lộ stack hay message.
- Lý do: Express 5 chuyển lỗi bất đồng bộ vào error middleware, nếu không map thì Zod trả `500`.

### 4. `presign.ts`
- `createS3Signer({ client, bucket })` trả hàm `sign({ key, contentType, size })` trả `{ url, key, expiresIn }`.
- `expiresIn` luôn là `120` giây (nhỏ hơn mức 300 giây của đề).
- `ContentType` và `ContentLength` được gắn vào chữ ký, nên client không đổi được loại hay kích thước sau khi ký.
- `buildObjectKey(uid, contentType)` trả `uploads/<uid>/<uuid>.<đuôi>`; đuôi lấy từ contentType, không lấy từ tên file của client.

### 5. `mediaRouter.ts`
- `createMediaRouter({ verifyToken, sign })` có `POST /sign`, mount tại `/api/v2/media`.
- Thiếu hoặc sai token: `401`. Body sai: `400`. Thành công: `200` với `{ url, key, expiresIn }`.
- Khóa object luôn nằm dưới thư mục của uid trong token.

### 6. `postModel.ts`
- Mongoose 8, schema `Post`: `authorUid`, `username`, `caption`, `mediaKey`, bật `timestamps`.
- Có index `{ createdAt: -1 }` để feed lấy bài mới nhất (đề ghi `1` ở một chỗ, đây là chỗ sai của slide).

### 7. `app.ts`
- `createApp(deps)` ghép router và error middleware, không tự lắng nghe cổng.
- Không dùng `any`, không đọc biến môi trường ngoài `server.ts`.

## Cách chạy test
```bash
npm run test -w @lab6/api
npm run typecheck -w @lab6/api
npm run lint -w @lab6/api
```
