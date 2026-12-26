import * as Sentry from '@sentry/react';
import { z } from 'zod';

export interface ObservabilityEnv {
  VITE_SENTRY_DSN?: string | undefined;
  VITE_API_URL?: string | undefined;
  MODE?: string | undefined;
}

const DsnSchema = z.url({ protocol: /^https$/ });

/** Không có DSN hợp lệ thì không làm gì (chạy local, CI, demo): ứng dụng không bao giờ hỏng vì thiếu giám sát. */
export function initObservability(env: ObservabilityEnv): boolean {
  const parsed = DsnSchema.safeParse(env.VITE_SENTRY_DSN?.trim());
  if (!parsed.success) return false;

  const production = env.MODE === 'production';
  const tracePropagationTargets: string[] = ['localhost'];
  if (env.VITE_API_URL) {
    try {
      tracePropagationTargets.push(new URL(env.VITE_API_URL).origin);
    } catch {
      // URL API sai thì bỏ qua: chỉ mất việc gắn header truy vết, không ảnh hưởng ứng dụng.
    }
  }

  Sentry.init({
    dsn: parsed.data,
    environment: env.MODE,
    integrations: [Sentry.browserTracingIntegration()],
    // Production chỉ lấy mẫu 20% để giữ hạn mức; dev lấy 100% để dễ kiểm tra. Không bật thêm tùy chọn nào gửi dữ liệu cá nhân.
    tracesSampleRate: production ? 0.2 : 1.0,
    tracePropagationTargets,
  });
  return true;
}

const MILLISECOND_METRICS = new Set(['LCP', 'INP', 'FCP', 'TTFB']);

/**
 * LCP, INP, FCP, TTFB đo bằng mili giây. CLS là điểm số không đơn vị: slide ghi `millisecond` cho cả ba là sai với CLS.
 * Giá trị âm, NaN, Infinity và tên chỉ số lạ bị bỏ qua.
 */
export function trackCoreWebVitals(metric: { name: string; value: number }): void {
  if (!Number.isFinite(metric.value) || metric.value < 0) return;
  if (MILLISECOND_METRICS.has(metric.name)) {
    Sentry.setMeasurement(metric.name, metric.value, 'millisecond');
  } else if (metric.name === 'CLS') {
    Sentry.setMeasurement(metric.name, metric.value, 'none');
  }
}
