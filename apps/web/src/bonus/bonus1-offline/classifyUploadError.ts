import { UploadError } from '../../sprints/sprint-2-media-upload/uploadEvidence';

export type ErrorClass = 'retry' | 'drop';

/**
 * `retry`: lỗi mạng hoặc máy chủ tạm thời, giữ trong hàng đợi và thử lại khi có mạng.
 * `drop`: gửi lại cũng vô ích (ảnh sai, chưa đăng nhập, bị từ chối), bỏ khỏi hàng đợi.
 */
export function classifyUploadError(error: unknown): ErrorClass {
  if (error instanceof TypeError) return 'retry'; // fetch báo mất mạng bằng TypeError
  if (error instanceof UploadError) {
    if (error.step === 'validate') return 'drop';
    const { status } = error;
    if (status === undefined) return 'retry';
    return status >= 500 || status === 408 || status === 429 ? 'retry' : 'drop';
  }
  return 'drop';
}
