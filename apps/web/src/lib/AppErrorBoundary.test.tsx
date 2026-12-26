import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppErrorBoundary } from './AppErrorBoundary';

describe('AppErrorBoundary', () => {
  const consoleError = vi.spyOn(console, 'error');
  beforeEach(() => consoleError.mockImplementation(() => undefined));
  afterEach(() => consoleError.mockReset());

  function Boom(): never {
    throw new Error('boom');
  }

  it('renders children when nothing fails', () => {
    render(
      <AppErrorBoundary>
        <p>bình thường</p>
      </AppErrorBoundary>,
    );
    expect(screen.getByText('bình thường')).toBeInTheDocument();
  });

  it('shows an accessible alert instead of a blank page when a child throws, without leaking the error text', () => {
    render(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>,
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Đã có lỗi xảy ra');
    expect(alert).not.toHaveTextContent('boom');
  });
});
