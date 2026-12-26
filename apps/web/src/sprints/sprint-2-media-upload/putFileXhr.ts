import { UploadError, type PutFile } from './uploadEvidence';

// fetch chưa báo được tiến trình tải lên, nên dùng XMLHttpRequest cho bước PUT trực tiếp lên kho.
export const putFileXhr: PutFile = ({ url, file, contentType, onProgress, signal }) =>
  new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new UploadError('put', `Storage answered ${xhr.status}`, xhr.status));
      }
    };
    xhr.onerror = () => {
      reject(new UploadError('put', 'Lỗi mạng khi tải ảnh lên'));
    };
    xhr.onabort = () => {
      reject(new UploadError('put', 'Đã hủy tải ảnh lên'));
    };

    if (signal) {
      if (signal.aborted) {
        reject(new UploadError('put', 'Đã hủy tải ảnh lên'));
        return;
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }
    xhr.send(file);
  });
