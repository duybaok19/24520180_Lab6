import { StrictMode, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

export function mountApp(container: HTMLElement | null, app: ReactElement): Root {
  if (!container) {
    throw new Error('Root container missing');
  }
  const root = createRoot(container);
  root.render(<StrictMode>{app}</StrictMode>);
  return root;
}