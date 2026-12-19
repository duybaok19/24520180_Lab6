# Exercise 2.2 - Agent loop có giới hạn và cổng duyệt

Dùng `ToolLoopAgent` của gói `ai` (đã kiểm tra trong `node_modules`, phiên bản 7.x):
- Điều kiện dừng là `isStepCount(n)` (có bí danh `stepCountIs`). Slide Exercise 2.2 ghi `isStepCount(20)` còn chỗ khác ghi 15; bài này dùng 15.
- Cổng duyệt là `toolApproval` (không phải tên khác): `'user-approval'` làm agent trả `tool-approval-request` và KHÔNG chạy tool cho tới khi có `tool-approval-response`.

## Contract

### `agentPolicy.ts`
- `MAX_AGENT_STEPS = 15`.
- `buildToolApproval(toolNames, readOnlyTools)` trả map `{ [tên]: 'user-approval' }` cho MỌI tool không nằm trong `readOnlyTools` (mặc định từ chối nếu quên khai báo, an toàn hơn danh sách đen).

### `createDevAgent.ts`
- `createDevAgent({ model, tools, readOnlyTools })` trả `ToolLoopAgent` với `stopWhen: isStepCount(MAX_AGENT_STEPS)` và `toolApproval` lấy từ `buildToolApproval`.
- Vòng lặp không bao giờ vượt `MAX_AGENT_STEPS` bước, kể cả khi model luôn gọi tool.
- Tool chỉ đọc chạy ngay, không cần duyệt.
- Tool ghi/sửa: chưa chạy cho tới khi được duyệt; bị từ chối thì không chạy.
- Test dùng `MockLanguageModelV4` từ `ai/test`, không gọi mạng và không cần khóa.

## Cách chạy test
```bash
npm run test -w @lab6/mcp-audit-server
```
