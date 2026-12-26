import * as Sentry from '@sentry/react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppErrorBoundary, initObservability, trackCoreWebVitals } from './observability';

vi.mock('@sentry/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@sentry/react')>();
  return {
    ...actual,
    init: vi.fn(),
    browserTracingIntegration: vi.fn(() => ({ name: 'BrowserTracing' })),
    setMeasurement: vi.fn(),
  };
});

// Chuỗi DSN mẫu, không phải dự án thật.
const dsn = 'https://publickey@o0.ingest.example.com/1';

beforeEach(() => {
  vi.mocked(Sentry.init).mockClear();
  vi.mocked(Sentry.setMeasurement).mockClear();
});

describe('initObservability', () => {
  it.each([undefined, '', '   '])('does nothing and reports false when the DSN is %j', (value) => {
    expect(initObservability({ VITE_SENTRY_DSN: value })).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('does nothing for a DSN that is not an https url, instead of crashing the app', () => {
    expect(initObservability({ VITE_SENTRY_DSN: 'not a url' })).toBe(false);
    expect(initObservability({ VITE_SENTRY_DSN: 'http://publickey@o0.ingest.example.com/1' })).toBe(false);
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('initialises Sentry with browser tracing and no personal data', () => {
    expect(initObservability({ VITE_SENTRY_DSN: dsn, MODE: 'production' })).toBe(true);
    expect(Sentry.init).toHaveBeenCalledOnce();
    const options = vi.mocked(Sentry.init).mock.calls[0]?.[0];
    expect(options).toMatchObject({ dsn, environment: 'production', sendDefaultPii: false });
    expect(Sentry.browserTracingIntegration).toHaveBeenCalledOnce();
    expect(options?.integrations).toEqual([{ name: 'BrowserTracing' }]);
  });

  it('samples every trace in development but only a fraction in production', () => {
    initObservability({ VITE_SENTRY_DSN: dsn, MODE: 'development' });
    initObservability({ VITE_SENTRY_DSN: dsn, MODE: 'production' });
    const [dev, prod] = vi.mocked(Sentry.init).mock.calls.map((call) => call[0]?.tracesSampleRate);
    expect(dev).toBe(1);
    expect(prod).toBe(0.2);
  });

  it('only propagates trace headers to localhost and to our own API origin', () => {
    initObservability({ VITE_SENTRY_DSN: dsn, VITE_API_URL: 'https://api.example.com/v1' });
    const targets = vi.mocked(Sentry.init).mock.calls[0]?.[0]?.tracePropagationTargets;
    expect(targets).toEqual(['localhost', 'https://api.example.com']);
  });

  it('propagates to localhost only when no API url is configured', () => {
    initObservability({ VITE_SENTRY_DSN: dsn });
    expect(vi.mocked(Sentry.init).mock.calls[0]?.[0]?.tracePropagationTargets).toEqual(['localhost']);
  });
});

describe('trackCoreWebVitals', () => {
  it.each([
    ['LCP', 2100],
    ['INP', 180],
    ['FCP', 900],
    ['TTFB', 300],
  ])('records %s in milliseconds', (name, value) => {
    trackCoreWebVitals({ name, value });
    expect(Sentry.setMeasurement).toHaveBeenCalledWith(name, value, 'millisecond');
  });

  it('records CLS as a unitless score, not milliseconds', () => {
    trackCoreWebVitals({ name: 'CLS', value: 0.05 });
    expect(Sentry.setMeasurement).toHaveBeenCalledWith('CLS', 0.05, 'none');
  });

  it('ignores unknown metrics and values that are not finite numbers', () => {
    trackCoreWebVitals({ name: 'FID', value: 10 });
    trackCoreWebVitals({ name: 'LCP', value: Number.NaN });
    trackCoreWebVitals({ name: 'LCP', value: Number.POSITIVE_INFINITY });
    trackCoreWebVitals({ name: 'LCP', value: -1 });
    expect(Sentry.setMeasurement).not.toHaveBeenCalled();
  });
});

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
