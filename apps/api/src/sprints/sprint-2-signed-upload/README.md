# Sprint 2 - Signed direct media upload

## Contract
1. `sniffImageType(bytes)`: nhận các byte đầu của tệp, trả `image/jpeg` (FF D8 FF), `image/png` (89 50 4E 47 0D 0A 1A 0A), `image/webp` ("RIFF" + 4 byte + "WEBP") hoặc `null`. Không tin `Content-Type` do client khai.
2. `POST /api/v2/media/sign` nhận thêm `head` (base64 của tối đa 32 byte đầu tệp). Server giải mã, dò chữ ký; nếu không khớp `contentType` đã khai thì trả 400 `content_mismatch` và KHÔNG ký. Giới hạn trung thực: client độc hại có thể gửi `head` giả, nên đây là lớp chặn nhầm lẫn và tệp giả mạo đơn giản, không thay thế việc quét tệp sau khi upload.
3. `POST /api/v2/posts` (cần Bearer): `caption` 1 đến 500 ký tự, `username` 1 đến 50 ký tự, `mediaKey` phải nằm trong thư mục `uploads/<uid>/` của chính người gọi; `authorUid` lấy từ token. Trả 201 với `mediaUrl = CDN_BASE_URL/mediaKey`. Sai dữ liệu trả 400, thiếu token trả 401.
4. `GET /api/v2/posts` (công khai): tối đa 20 bài, mới nhất trước, JSON có `_id`, `authorUid`, `username`, `caption`, `mediaUrl`, `createdAt` (ISO).
5. Web: `uploadEvidence` kiểm tra 5MB và MIME ở client, đọc byte đầu, xin URL ký, PUT thẳng lên kho (có tiến trình), rồi gửi `mediaKey` cho `/posts`. Lỗi ở bước nào thì dừng ở bước đó. Thành phần `ImageUpload` hiện thanh tiến trình.

## Cách chạy test
```
npm run test -w @lab6/api -- src/sprints/sprint-2-signed-upload
npm run test -w @lab6/web -- src/sprints/sprint-2-media-upload
```
