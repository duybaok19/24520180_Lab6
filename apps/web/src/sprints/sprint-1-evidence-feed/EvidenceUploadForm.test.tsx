import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EvidenceUploadForm } from './EvidenceUploadForm';

const image = new File(['x'], 'bang-chung.png', { type: 'image/png' });

describe('EvidenceUploadForm', () => {
  it('links both fields to visible labels', () => {
    render(<EvidenceUploadForm onSubmit={() => undefined} />);
    expect(screen.getByLabelText('Chú thích')).toBeInTheDocument();
    expect(screen.getByLabelText('Ảnh bằng chứng')).toHaveAttribute('type', 'file');
  });

  it('does not submit and reports an error when the caption is empty', async () => {
    const onSubmit = vi.fn();
    render(<EvidenceUploadForm onSubmit={onSubmit} />);
    await userEvent.upload(screen.getByLabelText('Ảnh bằng chứng'), image);
    await userEvent.click(screen.getByRole('button', { name: 'Gửi bằng chứng' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Cần nhập chú thích');
  });

  it('does not submit and reports an error when no image is chosen', async () => {
    const onSubmit = vi.fn();
    render(<EvidenceUploadForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Chú thích'), 'Một chú thích');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi bằng chứng' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Cần chọn một ảnh');
  });

  it('rejects an image larger than 5MB', async () => {
    const onSubmit = vi.fn();
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'lon.png', { type: 'image/png' });
    render(<EvidenceUploadForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Chú thích'), 'Ảnh lớn');
    await userEvent.upload(screen.getByLabelText('Ảnh bằng chứng'), big);
    await userEvent.click(screen.getByRole('button', { name: 'Gửi bằng chứng' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Ảnh tối đa 5MB');
  });

  it('submits a FormData with the trimmed caption and the file', async () => {
    const onSubmit = vi.fn();
    render(<EvidenceUploadForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Chú thích'), '  Bằng chứng hiệp 1  ');
    await userEvent.upload(screen.getByLabelText('Ảnh bằng chứng'), image);
    await userEvent.click(screen.getByRole('button', { name: 'Gửi bằng chứng' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const form = onSubmit.mock.calls[0]?.[0] as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect(form.get('caption')).toBe('Bằng chứng hiệp 1');
    expect((form.get('file') as File).name).toBe('bang-chung.png');
  });
});
