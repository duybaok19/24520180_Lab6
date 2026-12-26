# Homework 1 - Media Social Platform (frontend)

## Contract
Dữ liệu hư cấu. Mỗi mục là một cặp commit: test đỏ rồi code.

1. `feedReducer`: trạng thái là danh sách `{ post, pending }`. `received` thêm bài lên đầu nếu `_id` chưa có. `pending` thêm bài tạm (id tạm) lên đầu. `confirmed` thay bài tạm bằng bài thật tại đúng vị trí; nếu bài thật đã đến trước qua Pusher thì chỉ bỏ bài tạm. `failed` bỏ bài tạm (rollback). Không bao giờ sửa mảng cũ.
2. `fetchPosts`: gọi `GET /api/v2/posts` có `AbortSignal`, kiểm tra `response.ok`, kiểm tra từng phần tử bằng `PostSchema`; một phần tử sai thì bỏ phần tử đó, không làm hỏng cả danh sách.
3. `EvidencePostCard` nhận `pending`: hiện "Đang đăng" và `aria-busy`, khóa nút Chia sẻ.
4. `useLiveFeed`: dùng reducer, gộp bài từ Pusher theo `_id`, dọn `unbind_all` + `unsubscribe` + `disconnect` khi unmount, và trả `addPending/confirm/fail` cho giao diện.
5. `FeedApp`: ghép Stories, form tải ảnh có tiến trình, dòng bằng chứng. Khi gửi, bài tạm hiện NGAY với ảnh xem trước; thành công thì thay bằng bài thật, thất bại thì gỡ bài tạm và báo lỗi. Bài thật đến từ Pusher trước hay sau đều không bị đúp.
6. `readPublicConfig`: đọc các biến `VITE_*` qua Zod, thiếu biến nào thì trả `null` (chạy chế độ demo), không bao giờ đọc biến bí mật.
7. Không còn thư viện hay đường dẫn cũ: không GridFS, không `*.herokuapp.com`, không `ReactDOM.render`, không `form-data` trong mã nguồn và `package.json`.

## Cách chạy test
```
npm run test -w @lab6/web -- src/homework/hw1-media-social
npm run test -w @lab6/api -- src/homework/hw1-media-api
```
