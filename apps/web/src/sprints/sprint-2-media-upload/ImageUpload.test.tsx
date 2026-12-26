import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Post } from '../../types/post';
import { ImageUpload, type UploadFn } from './ImageUpload';
import { QueuedForSyncError } from '../../bonus/bonus1-offline/queuedForSync';
import { UploadError } from './uploadEvidence';

const post: Post = {
  _id: 'p1',
  authorUid: 'user-1',
  username: 'binh',
  caption: 'Bằng chứng',
  mediaUrl: 'https://cdn.example.com/uploads/user-1/abc.png',
  createdAt: '2026-12-18T08:00:00.000Z',
};

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText('Chú thích'), 'Bằng chứng');
  await userEvent.upload(screen.getByLabelText('Ảnh bằng chứng'), new File(['x'], 'a.png', { type: 'image/png' }));
  await userEvent.click(screen.getByRole('button', { name: 'Gửi bằng chứng' }));
}

describe('ImageUpload', () => {
  it('starts with the form and no progress bar', () => {
    render(<ImageUpload upload={vi.fn()} onCreated={() => undefined} />);
    expect(screen.getByLabelText('Chú thích')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('shows a progress bar that follows the reported percentage and hides the form meanwhile', async () => {
    let report: (percent: number) => void = () => undefined;
    let finish: (value: Post) => void = () => undefined;
    const upload = vi.fn<UploadFn>(
      ({ onProgress }) =>
        new Promise<Post>((resolve) => {
          report = onProgress;
          finish = resolve;
        }),
    );
    render(<ImageUpload upload={upload} onCreated={() => undefined} />);
    await fillAndSubmit();

    const bar = screen.getByRole('progressbar', { name: 'Tiến trình tải ảnh' });
    expect(bar).toHaveAttribute('value', '0');
    expect(screen.queryByLabelText('Chú thích')).not.toBeInTheDocument();

    act(() => {
      report(60);
    });
    expect(screen.getByRole('progressbar', { name: 'Tiến trình tải ảnh' })).toHaveAttribute('value', '60');
    expect(screen.getByText('60%')).toBeInTheDocument();

    await act(async () => {
      finish(post);
    });
  });

  it('passes the caption and the file to upload exactly once', async () => {
    const upload = vi.fn<UploadFn>(async () => post);
    render(<ImageUpload upload={upload} onCreated={() => undefined} />);
    await fillAndSubmit();
    expect(upload).toHaveBeenCalledTimes(1);
    const args = upload.mock.calls[0]?.[0];
    expect(args?.caption).toBe('Bằng chứng');
    expect(args?.file.name).toBe('a.png');
  });

  it('calls onCreated and announces success', async () => {
    const onCreated = vi.fn();
    render(<ImageUpload upload={async () => post} onCreated={onCreated} />);
    await fillAndSubmit();
    expect(onCreated).toHaveBeenCalledWith(post);
    expect(await screen.findByRole('status')).toHaveTextContent('Đã đăng bằng chứng');
  });

  it('asks the user to sign in again on a 401 and brings the form back', async () => {
    const onCreated = vi.fn();
    const upload = vi.fn<UploadFn>(async () => {
      throw new UploadError('sign', 'Server answered 401', 401);
    });
    render(<ImageUpload upload={upload} onCreated={onCreated} />);
    await fillAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Cần đăng nhập lại');
    expect(screen.getByLabelText('Chú thích')).toBeInTheDocument();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('shows the validation message of the upload flow', async () => {
    const upload = vi.fn<UploadFn>(async () => {
      throw new UploadError('validate', 'Ảnh tối đa 5MB');
    });
    render(<ImageUpload upload={upload} onCreated={() => undefined} />);
    await fillAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Ảnh tối đa 5MB');
  });

  it('shows a generic message for an unexpected failure without leaking details', async () => {
    const upload = vi.fn<UploadFn>(async () => {
      throw new Error('mongodb://secret-host exploded');
    });
    render(<ImageUpload upload={upload} onCreated={() => undefined} />);
    await fillAndSubmit();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Tải ảnh lên thất bại');
    expect(alert).not.toHaveTextContent('secret');
  });

  it('tells the user the evidence is saved and will be sent later when the upload was queued offline (bonus 1)', async () => {
    const upload = vi.fn<UploadFn>(async () => {
      throw new QueuedForSyncError();
    });
    render(<ImageUpload upload={upload} onCreated={() => undefined} />);
    await fillAndSubmit();
    expect(await screen.findByRole('status')).toHaveTextContent('Đã lưu, sẽ tự gửi khi có mạng');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Chú thích')).toBeInTheDocument();
  });
});
