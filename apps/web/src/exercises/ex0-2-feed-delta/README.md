# Exercise 0.2 - Native FormData, key ổn định và Delta Feed

Thư mục: `apps/web/src/exercises/ex0-2-feed-delta/` (riêng `Post` nằm ở `apps/web/src/types/post.ts`)
Chạy test: `npm run test -w @lab6/web -- ex0-2 types`

## Lỗi cũ cần diệt
- Package Node `form-data` trong code trình duyệt và tự đặt boundary multipart.
- Lỗi gõ sai biến `postDat` gây ReferenceError.
- Thiếu `key={post._id}` khi `.map()`.
- `console.log` nằm trong JSX; `<div>` bấm được thay vì `<button>`.
- Mỗi sự kiện realtime lại tải lại cả `/posts`.
- Quên `unbind_all()` và `disconnect()` khi unmount.

## Contract

### 1. `src/types/post.ts`
- `PostSchema` (Zod): `_id`, `authorUid`, `username`, `caption` (string), `mediaUrl` (URL http hoặc https, từ chối `javascript:` và các scheme khác), `createdAt` (chuỗi ISO datetime).
- Xuất `type Post = z.infer<typeof PostSchema>`.

### 2. `mergePost.ts`
- `mergePost(posts, incoming)`: trả mảng mới có `incoming` ở đầu nếu `_id` chưa có.
- Nếu `_id` đã có thì trả về CHÍNH mảng cũ (cùng tham chiếu), không đổi gì.
- Không sửa mảng đầu vào.

### 3. `buildEvidenceForm.ts`
- `buildEvidenceForm({ caption, file })` trả về một `FormData` có sẵn của trình duyệt, chứa `caption` và `file`.
- `submitEvidence(input, { fetchFn, url, token, signal })` gửi POST với body là `FormData`.
- KHÔNG tự đặt header `Content-Type` (để trình duyệt tự tính boundary). Có header `Authorization: Bearer <token>`.
- Phản hồi `!ok` thì ném lỗi; `ok` thì trả JSON.

### 4. `useSocialFeed.ts`
- `useSocialFeed(initialPosts, createPusher)`: `createPusher()` trả đối tượng giống Pusher (`subscribe`, `unsubscribe`, `disconnect`).
- Đăng ký kênh `posts`, bắt sự kiện `inserted`; dữ liệu đi qua `PostSchema.safeParse`, sai thì bỏ qua.
- Dữ liệu đúng thì gộp bằng `mergePost` (không refetch).
- Chỉ đăng ký 1 lần; khi unmount gọi `unbind_all()`, `unsubscribe('posts')`, `disconnect()` đúng 1 lần.
- Trả về `{ posts }`.

### 5. `PostList.tsx`
- Mỗi bài là một `<article>` với `key={post._id}` (không có cảnh báo key trong console).
- Nút Like là `<button>` có `aria-pressed` và `aria-label`, bấm đổi trạng thái.
- Không gọi `console.log` khi render.

## Không làm
- Không dùng package `form-data`.
