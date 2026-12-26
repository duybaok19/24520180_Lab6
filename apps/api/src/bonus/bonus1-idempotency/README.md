# Bonus Homework 1: Idempotency, giao diện lạc quan và hàng đợi offline

## Hợp đồng (viết trước khi code)

API (`apps/api`, `POST /api/v2/posts`):
1. Body nhận thêm `clientRequestId` (UUID, tùy chọn để client cũ vẫn chạy). Thiếu thì hành vi như cũ (mỗi lần gọi tạo một bài, 201).
2. Có `clientRequestId`: nếu người gọi đã có bài với id đó thì trả lại đúng bài đã lưu với HTTP 200, không ghi thêm dòng nào ("cached 200"). Lần đầu tạo mới trả 201.
3. Phạm vi theo người dùng: cùng `clientRequestId` nhưng khác `uid` là hai yêu cầu độc lập, và không bao giờ lộ bài của người khác.
4. Hai request song song cùng id: đúng một bài được tạo. Request thua cuộc (kho báo trùng khóa `DuplicatePostError`) đọc lại bài đã có và trả 200. Nếu đọc lại không thấy thì lỗi được ném tiếp, không nuốt.
5. Mongoose: `clientRequestId` có chỉ mục duy nhất theo cặp `(authorUid, clientRequestId)` và là chỉ mục từng phần (chỉ khi có giá trị chuỗi), để các bài không có id không đụng nhau.
6. Phản hồi có `clientRequestId` để client nhận ra bản phát lại của chính mình.

Web (`apps/web`):
7. `createClientRequestId()` dùng `crypto.randomUUID()`.
8. `shouldIgnoreEcho(event, pendingIds)`: sự kiện Pusher mang `clientRequestId` đang chờ thì bỏ qua (tránh thẻ trùng giữa bản lạc quan và bản phát sóng).
9. `useOptimistic` của React 19 giữ thẻ đang đăng; khi thất bại thẻ tự biến mất và có thông báo lỗi kèm nút thử lại. Bấm đúp chỉ gửi một request (khóa trong khi đang gửi).
10. Hàng đợi offline bằng IndexedDB: yêu cầu thất bại do mạng được lưu lại cùng `clientRequestId`, thẻ có nhãn "Chờ đồng bộ", và sự kiện `online` đẩy hàng đợi đi theo thứ tự. Lỗi 4xx thì bỏ khỏi hàng đợi (gửi lại cũng vô ích), lỗi mạng hoặc 5xx thì giữ lại.

Giới hạn trung thực: IndexedDB chỉ được kiểm tra trong Chrome thật bằng Playwright; kho chứa trong test đơn vị là bản giả trong bộ nhớ.

## Cách chạy test
```
npm run test -w @lab6/api -- src/sprints/sprint-2-signed-upload/postsRouter.test.ts
npm run test -w @lab6/web -- src/bonus/bonus1-offline
npm run e2e
```
