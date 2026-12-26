import { useState } from 'react';
import { EvidenceUploadForm } from '../sprint-1-evidence-feed/EvidenceUploadForm';
import type { Post } from '../../types/post';
import { QueuedForSyncError } from '../../bonus/bonus1-offline/queuedForSync';
import { UploadError } from './uploadEvidence';

export type UploadFn = (input: { file: File; caption: string; onProgress: (percent: number) => void }) => Promise<Post>;

interface ImageUploadProps {
  upload: UploadFn;
  onCreated: (post: Post) => void;
}

type Status = 'idle' | 'uploading' | 'done' | 'queued';

function messageFor(error: unknown): string {
  if (error instanceof UploadError) {
    if (error.status === 401) return 'Cần đăng nhập lại';
    if (error.step === 'validate') return error.message;
  }
  return 'Tải ảnh lên thất bại, hãy thử lại';
}

export function ImageUpload({ upload, onCreated }: ImageUploadProps) {
  const [status, setStatus] = useState<Status>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(form: FormData) {
    const file = form.get('file');
    const caption = form.get('caption');
    if (!(file instanceof File) || typeof caption !== 'string') return;

    setError(null);
    setProgress(0);
    setStatus('uploading');
    try {
      const post = await upload({ file, caption, onProgress: setProgress });
      setStatus('done');
      onCreated(post);
    } catch (caught) {
      if (caught instanceof QueuedForSyncError) {
        setStatus('queued');
        return;
      }
      setError(messageFor(caught));
      setStatus('idle');
    }
  }

  if (status === 'uploading') {
    return (
      <div>
        <progress aria-label="Tiến trình tải ảnh" value={progress} max={100} />
        <span>{progress}%</span>
      </div>
    );
  }

  return (
    <div>
      {status === 'done' ? <p role="status">Đã đăng bằng chứng</p> : null}
      {status === 'queued' ? <p role="status">Đã lưu, sẽ tự gửi khi có mạng</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <EvidenceUploadForm onSubmit={(form) => void handleSubmit(form)} />
    </div>
  );
}
