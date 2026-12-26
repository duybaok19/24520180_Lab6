# Sprint 1 - Social Evidence Feed

## Contract
Dữ liệu hư cấu, không dùng tên người thật. Mỗi mục là một commit nhỏ: test đỏ trước, code sau.

1. `types.ts`: `StorySchema` (Zod) với `id`, `title` (không rỗng), `imageUrl` (chỉ http/https), `verified` (boolean), `occurredAt` (ISO datetime). `StoryProps = z.infer<typeof StorySchema>`, `PostProps = { post: Post; onShare?: (post: Post) => void }`.
2. `StoriesStrip`: `<section aria-label>` chứa danh sách; mỗi story là một `<button>` có `aria-label`; story đã xác minh có chữ "Đã xác minh" (không chỉ dựa vào màu). Gọi `onSelect(story)` khi bấm.
3. `EvidencePostCard`: `<article>` có 3 nút Thích / Xác minh / Chia sẻ. Thích và Xác minh có `aria-pressed` đổi theo trạng thái và `aria-label` nêu rõ bài nào. Chia sẻ gọi `onShare(post)`.
4. `usePusherDelta`: thêm bài mới lên ĐẦU danh sách, bỏ qua bài trùng `_id`, bỏ qua dữ liệu sai schema, dọn kênh khi unmount.
5. `PostStream`: dùng `usePusherDelta` và vẽ `EvidencePostCard` với `key={post._id}`; danh sách rỗng hiện thông báo. Không có cảnh báo console.
6. `EvidenceUploadForm` (vỏ): `<form onSubmit>`, `<label htmlFor={useId()}>` cho ô chú thích và ô chọn ảnh, báo lỗi khi thiếu chú thích hoặc ảnh, gọi `onSubmit(FormData)` khi hợp lệ.

## Cách chạy test
```
npm run test -w @lab6/web -- src/sprints/sprint-1-evidence-feed
```
