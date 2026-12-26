import { useId, useState, type FormEvent } from 'react';
import { buildEvidenceForm } from '../../exercises/ex0-2-feed-delta/buildEvidenceForm';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface EvidenceUploadFormProps {
  onSubmit: (form: FormData) => void;
}

export function EvidenceUploadForm({ onSubmit }: EvidenceUploadFormProps) {
  const captionId = useId();
  const fileId = useId();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Đọc trực tiếp từ các ô nhập: new FormData(form) trong jsdom trả về File rỗng cho ô chọn ảnh.
    const { elements } = event.currentTarget;
    const captionInput = elements.namedItem('caption');
    const fileInput = elements.namedItem('file');
    const caption = captionInput instanceof HTMLInputElement ? captionInput.value.trim() : '';
    const file = fileInput instanceof HTMLInputElement ? (fileInput.files?.[0] ?? null) : null;

    if (caption === '') {
      setError('Cần nhập chú thích');
      return;
    }
    if (!file || file.size === 0) {
      setError('Cần chọn một ảnh');
      return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Chỉ nhận ảnh JPEG, PNG hoặc WebP');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Ảnh tối đa 5MB');
      return;
    }
    setError(null);
    onSubmit(buildEvidenceForm({ caption, file }));
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div>
        <label htmlFor={captionId}>Chú thích</label>
        <input id={captionId} name="caption" type="text" maxLength={500} />
      </div>
      <div>
        <label htmlFor={fileId}>Ảnh bằng chứng</label>
        <input id={fileId} name="file" type="file" accept={ALLOWED_TYPES.join(',')} />
      </div>
      {error ? <p role="alert">{error}</p> : null}
      <button type="submit">Gửi bằng chứng</button>
    </form>
  );
}
