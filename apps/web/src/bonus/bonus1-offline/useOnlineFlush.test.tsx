import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useOnlineFlush } from './useOnlineFlush';

function Probe({ flush }: { flush: () => Promise<void> }) {
  useOnlineFlush(flush);
  return null;
}

describe('useOnlineFlush', () => {
  it('flushes once on mount when the browser is online', () => {
    const flush = vi.fn(async () => undefined);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    render(<Probe flush={flush} />);
    expect(flush).toHaveBeenCalledTimes(1);
  });

  it('does not flush on mount while offline', () => {
    const flush = vi.fn(async () => undefined);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<Probe flush={flush} />);
    expect(flush).not.toHaveBeenCalled();
  });

  it('flushes every time the window fires online', () => {
    const flush = vi.fn(async () => undefined);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<Probe flush={flush} />);
    act(() => {
      window.dispatchEvent(new Event('online'));
      window.dispatchEvent(new Event('online'));
    });
    expect(flush).toHaveBeenCalledTimes(2);
  });

  it('stops listening after unmount', () => {
    const flush = vi.fn(async () => undefined);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { unmount } = render(<Probe flush={flush} />);
    unmount();
    window.dispatchEvent(new Event('online'));
    expect(flush).not.toHaveBeenCalled();
  });
});
