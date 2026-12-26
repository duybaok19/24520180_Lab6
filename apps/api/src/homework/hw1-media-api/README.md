# Homework 1 - Media API (backend)

## Contract
Phần API của Homework 1 gần như là Sprint 2 (`/api/v2/media/sign`, `/api/v2/posts`, 401, Mongoose 8, `timestamps`, index `createdAt`). Phần riêng của Homework 1 là "không còn nợ cũ":

1. `findLegacyDebt(files)` trả danh sách `{ rule, path, line }` khi thấy: gói lưu tệp GridFS (stream và multer storage), địa chỉ `*.herokuapp.com`, `ReactDOM.render`, gói `form-data` trong web, cờ Mongoose cũ `useNewUrlParser` / `useUnifiedTopology`, Firebase v8 (`from 'firebase'` không có đường dẫn con).
2. Test quét toàn bộ mã nguồn thật của monorepo (bỏ qua file test và tài liệu) và phải ra danh sách rỗng.
3. Ghi chú đối chiếu đề: slide Sprint 2 ghi index `createdAt: -1`, slide Homework 1 ghi `{ createdAt: 1 }`. Giữ `-1` (giảm dần) vì rubric ghi "createdAt descending"; Mongo vẫn dùng index này để sắp xếp tăng dần khi cần.

## Cách chạy test
```
npm run test -w @lab6/api -- src/homework/hw1-media-api
```
