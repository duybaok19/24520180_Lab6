# Homework 3: Man Dan FC tracker, CI/CD và quan sát hệ thống

Man Dan FC là câu lạc bộ hư cấu; mọi đội, trận và lời bình trong thư mục này là dữ liệu mẫu, không có người thật.

## Hợp đồng (viết trước khi code)

1. `currentLosingStreak(matches)` trả số trận thua liên tiếp tính từ trận mới nhất. Dữ liệu vào có thể không theo thứ tự thời gian và không bị sửa đổi. Hòa hoặc thắng ngắt chuỗi. Danh sách rỗng trả 0. `longestLosingStreak(matches)` trả chuỗi thua dài nhất trong cả mùa.
   - Hai trận cùng `playedAt` giữ nguyên thứ tự đưa vào (sắp xếp ổn định).
   - `MatchSchema` kiểm tra bằng Zod: `playedAt` là ISO datetime, `result` chỉ là `W`, `D` hoặc `L`.
2. `buildTable(records)` tính `played`, `points` (thắng 3, hòa 1, thua 0), `goalDifference` và `position`; xếp theo điểm, hiệu số, bàn thắng, rồi tên. Số liệu âm hoặc không nguyên bị `TeamRecordSchema` từ chối.
3. `relegationGap(table, club)` trả `{ position, secondFromBottom, pointsDelta }` với `pointsDelta = điểm của club - điểm của đội xếp thứ hai từ dưới lên`; trả `null` khi bảng có dưới 2 đội hoặc không có club đó.
4. `StreakTracker` là component trợ năng: một `h1`, bộ đếm `role="status"` (vùng live), bảng có `caption` và `scope="col"`, dòng của câu lạc bộ có `aria-current="true"`, phần phản ứng cổ động viên dùng lại `StoriesStrip`.
5. Đường dẫn `#/tracker` mở trang này; `?scenario=` chọn bộ dữ liệu mẫu để kiểm thử biên (chuỗi thua 3, hòa ngắt chuỗi, chưa có trận nào).
6. `observability.ts`: `initObservability(env)` không làm gì khi thiếu `VITE_SENTRY_DSN`; có DSN thì gọi `Sentry.init` với `browserTracingIntegration()`. `trackCoreWebVitals` ghi LCP và INP bằng đơn vị `millisecond`, còn CLS là số không đơn vị (`none`), vì slide đưa cả ba vào `millisecond` là sai với CLS.
7. CI chạy `typecheck`, `lint`, `test` và Playwright trên mỗi push/PR (đã có trong `.github/workflows/ci.yml`).

Phần triển khai trực tuyến, DSN Sentry thật và điểm Lighthouse trên URL thật do sinh viên thực hiện trên tài khoản của mình, không nằm trong mã.

## Cách chạy test
```
npm run test -w @lab6/web -- src/homework/hw3-streak-tracker
npm run e2e
```
