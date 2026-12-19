# Exercise 3.2 - Kỹ năng web developer 2026 (ghi chú cá nhân)

Ghi chú rút ra từ chính các bước làm Lab 6, mô tả điều đã thực hành, không phải khảo sát thị trường.

## Kỹ năng đã thực hành
- **Làm việc với AI có kiểm chứng:** không tin test xanh; phá thử code để chứng minh test bắt được lỗi. Có 7 lỗi thật của AI được ghi trong `AI_FAILURE_AUDIT.md`.
- **TypeScript strict + Zod:** kiểu và kiểm tra dữ liệu ở biên (schema bài viết, body upload, input tool MCP).
- **Bảo mật cơ bản:** chặn `javascript:` URL, URL ký sẵn ngắn hạn có ràng buộc kích thước, không bao giờ commit hay đọc `.env`, chặn path traversal.
- **Kiến trúc media hiện đại:** server chỉ ký URL, client upload trực tiếp lên object storage.
- **Agent và MCP:** server MCP chỉ đọc có `outputSchema`, `structuredContent`, `isError`; vòng lặp agent có giới hạn bước và cổng duyệt tay.
- **Kỷ luật Git/CI:** commit nhỏ theo Contract -> Test đỏ -> Code; CI chạy typecheck, lint, test.

## Việc nên học tiếp
- E2E bằng Playwright và kiểm tra accessibility bằng axe.
- Theo dõi lỗi và hiệu năng thật (Sentry, Web Vitals, Lighthouse) khi có bản deploy.
- Đọc `npm audit` và quyết định nâng cấp có chủ đích (ví dụ Mongoose 8 lên 9).
