# AI_FAILURE_AUDIT.md - Lab 6 (24520180)

Nhật ký các lỗi thật của AI gặp trong Lab 6 (chiếm 15% điểm). Mỗi lỗi phải đủ 4 phần.

## Bảng tổng hợp

| # | Bài | Loại lỗi | Nguồn | Commit sửa |
|---|-----|----------|-------|------------|
| 1 | | | | |

## Mẫu một mục (sao chép cho mỗi lỗi)

### N. Tiêu đề ngắn
- **Ngày / Bài:** YYYY-MM-DD, Exercise X
- **(1) Prompt đã dùng:** (dán nguyên văn, không có bí mật)
- **(2) Output sai của AI:** (đoạn code hoặc API bịa, chép nguyên văn)
- **(3) Nguyên nhân gốc:** (vì sao mô hình sai: dữ liệu cũ, trộn phiên bản, bỏ giới hạn bảo mật...)
- **(4) Cách sửa đã kiểm chứng:** (commit hash, test đỏ rồi xanh)

## Lỗi cần chú ý từ đầu (đã thấy trong slide, kiểm chứng lại bằng tài liệu hiện hành)
- Slide Ex 2.2 ghi `isStepCount(20)`, các slide khác ghi 15.
- Code ký URL kiểm tra 5MB ở body nhưng không ràng buộc vào URL đã ký.
- `ZodError` ném trong route Express 5 thành 500 nếu thiếu middleware (đề yêu cầu 400).
- `page.accessibility.snapshot()` (Playwright) và tên API `ToolLoopAgent` (`isStepCount`, `toolApproval`) có thể đã đổi.
- Code mẫu dùng `catch (err: any)` trong khi rubric cấm `any`.

## Quy tắc rút ra
1. (điền dần)
