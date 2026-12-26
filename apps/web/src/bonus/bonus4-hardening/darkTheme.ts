/** Bảng màu giao diện tối. Chữ >= 4.5:1, vòng focus và viền >= 3:1 (kiểm tra bằng `darkTheme.test.ts`). */
export const darkTheme = {
  background: '#0f172a',
  surface: '#1e293b',
  text: '#f1f5f9',
  mutedText: '#cbd5e1',
  link: '#93c5fd',
  errorText: '#fca5a5',
  buttonBackground: '#2563eb',
  buttonText: '#ffffff',
  focusRing: '#fbbf24',
  border: '#8da2c0',
} as const;

export type DarkTheme = typeof darkTheme;
