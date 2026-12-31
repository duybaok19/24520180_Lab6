# Ex 1.2 (phần Multer) - Route avatar nhỏ qua bộ nhớ

Ảnh của bài đăng đi theo đường **ký sẵn URL** (client tải thẳng lên kho), nên server không nhận tệp ở đó. Slide Exercise 1.2 và rubric chỉ yêu cầu Multer cho trường hợp **proxy tệp nhỏ (avatar) qua bộ nhớ**: Multer >= 2.3.0 (vá GHSA-qvfw-j98x-7q72, cài bản 2.5.0), giới hạn kích thước, `fileFilter` đồng bộ, kiểm tra magic byte. Thư mục này là route đó.

## Route
`POST /api/v2/users/me/avatar`, `multipart/form-data`, đúng một tệp ở trường `avatar`, không có trường chữ nào khác.

Thứ tự xử lý (không đổi được):
1. `requireAuth` (Firebase Bearer token) chạy **trước** Multer. Chưa đăng nhập thì trả 401 mà không đọc thân yêu cầu.
2. Multer `memoryStorage` với `limits`: `fileSize` = 2 MiB (`AVATAR_MAX_BYTES`), `files` = 1, `fields` = 0, `parts` = 2.
3. `fileFilter` **đồng bộ** (không `async`, không callback trễ): chỉ nhận `image/jpeg`, `image/png`, `image/webp`. `fileFilter` của Multer chỉ thấy tên và MIME khai báo, không thấy nội dung, nên đây mới là lớp lọc đầu.
4. Khi tệp đã nằm trong bộ nhớ: `sniffImageType(bytes)` phải ra đúng loại ảnh **và trùng với MIME khai báo**. Không trùng thì từ chối. Đây là lớp magic byte thật.
5. Chỉ sau khi qua cả hai lớp mới gọi `sink.save({ uid, bytes, contentType })`. `uid` lấy từ token, không bao giờ từ thân yêu cầu.

## Phản hồi
| Trường hợp | Mã | `error` |
|---|---|---|
| Thành công | 201 | không có; thân là `{ "avatarUrl": "<cdnBaseUrl>/<key>" }` |
| Thiếu hoặc sai Bearer token | 401 | `unauthorized` |
| MIME không phải jpeg, png, webp | 400 | `invalid_file_type` |
| Nội dung không phải ảnh, hoặc khác MIME khai báo | 400 | `content_mismatch` |
| Không có tệp (kể cả yêu cầu không phải multipart) | 400 | `file_required` |
| Tệp lớn hơn 2 MiB (đúng 2 MiB thì được) | 413 | `file_too_large` |
| Sai tên trường, nhiều tệp, có trường chữ, multipart hỏng | 400 | `invalid_upload` |
| `sink.save` ném lỗi | 500 | `internal_error` (qua `errorHandler`) |

Thân lỗi **không bao giờ** chứa thông điệp của Multer hay của kho.

## Kho (`AvatarSink`)
`save({ uid, bytes, contentType }) => Promise<string>` trả về khóa đối tượng. Bản S3/R2 (`createS3AvatarSink`) ghi `avatars/<uid>/<uuid>.<jpg|png|webp>` bằng `PutObjectCommand` có `ContentType` và `ContentLength`; `uid` chỉ được gồm chữ, số, `_`, `-` (tối đa 128 ký tự), ngược lại ném lỗi. Bản này được test bằng client giả.

## Điều cấm
- Multer < 2.3.0, `diskStorage` (không ghi ra đĩa), `fileFilter` bất đồng bộ.
- Tin `file.mimetype` hay tên tệp mà không kiểm tra byte.
- Lấy `uid` từ `req.body`.
- Trả `err.message` của Multer cho client.

## Giới hạn đã biết
Giới hạn 2 MiB và kiểm tra magic byte chỉ chống tệp sai loại và quá lớn, không quét mã độc trong ảnh hợp lệ. Chưa có giới hạn tần suất riêng cho route này.
