# Sprint 2 - Upload ảnh có ký sẵn (web)

Contract nằm ở `apps/api/src/sprints/sprint-2-signed-upload/README.md` (mục 5). Tóm tắt:
`uploadEvidence` kiểm tra 5MB và MIME, đọc byte đầu, xin URL ký (Bearer), PUT thẳng lên kho có tiến trình, rồi gửi `mediaKey` cho `/api/v2/posts`. `ImageUpload` hiện thanh tiến trình và báo lỗi.

## Cách chạy test
```
npm run test -w @lab6/web -- src/sprints/sprint-2-media-upload
```
