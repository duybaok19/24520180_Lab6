/** Mã duy nhất cho mỗi lần người dùng bấm gửi. Gửi lại cùng mã thì máy chủ trả bài cũ thay vì tạo bài mới. */
export function createClientRequestId(): string {
  return crypto.randomUUID();
}

/** Sự kiện phát sóng mang mã của yêu cầu đang chờ là bản của chính mình: bỏ qua, vì phản hồi HTTP sẽ thêm bài. */
export function shouldIgnoreEcho(event: { clientRequestId?: string | undefined }, pendingIds: ReadonlySet<string>): boolean {
  return event.clientRequestId !== undefined && pendingIds.has(event.clientRequestId);
}
