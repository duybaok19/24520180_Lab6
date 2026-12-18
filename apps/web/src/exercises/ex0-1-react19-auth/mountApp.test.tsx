import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { mountApp } from './mountApp';

const containers: HTMLElement[] = [];

function createContainer(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  containers.push(container);
  return container;
}

afterEach(() => {
  while (containers.length > 0) {
    containers.pop()?.remove();
  }
});

describe('mountApp', () => {
  it('throws a clear error when the root container is missing', () => {
    expect(() => mountApp(null, <p>Xin chào</p>)).toThrow('Root container missing');
  });

  it('renders the app inside the container', async () => {
    const container = createContainer();
    await act(async () => {
      mountApp(container, <p>Xin chào</p>);
    });
    expect(await screen.findByText('Xin chào')).toBeInTheDocument();
    expect(container).toContainElement(screen.getByText('Xin chào'));
  });

  it('wraps the app in StrictMode so development double renders happen', async () => {
    const container = createContainer();
    let renders = 0;
    function Probe() {
      renders += 1;
      return <p>probe</p>;
    }
    await act(async () => {
      mountApp(container, <Probe />);
    });
    expect(renders).toBeGreaterThanOrEqual(2);
  });

  it('returns a root that can unmount the app', async () => {
    const container = createContainer();
    let root: ReturnType<typeof mountApp> | undefined;
    await act(async () => {
      root = mountApp(container, <p>Xin chào</p>);
    });
    expect(screen.getByText('Xin chào')).toBeInTheDocument();
    await act(async () => {
      root?.unmount();
    });
    expect(screen.queryByText('Xin chào')).toBeNull();
  });

  it('does not touch the container when it is missing', () => {
    const container = createContainer();
    expect(() => mountApp(null, <p>Xin chào</p>)).toThrow();
    expect(container.childElementCount).toBe(0);
  });
});