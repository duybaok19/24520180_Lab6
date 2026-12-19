export interface EvidenceInput {
  caption: string;
  file: File;
}

export interface SubmitEvidenceOptions {
  fetchFn: typeof fetch;
  url: string;
  token: string;
  signal?: AbortSignal;
}

export function buildEvidenceForm({ caption, file }: EvidenceInput): FormData {
  const form = new FormData();
  form.append('caption', caption);
  form.append('file', file);
  return form;
}

export async function submitEvidence(
  input: EvidenceInput,
  { fetchFn, url, token, signal }: SubmitEvidenceOptions,
): Promise<unknown> {
  // Không tự đặt Content-Type: trình duyệt phải tự tính boundary của multipart.
  const init: RequestInit = {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: buildEvidenceForm(input),
  };
  if (signal) {
    init.signal = signal;
  }
  const response = await fetchFn(url, init);
  if (!response.ok) {
    throw new Error(`Upload failed with status ${response.status}`);
  }
  return response.json();
}
