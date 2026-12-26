import { act, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStreamedText } from './useStreamedText';

let frames: Map<number, FrameRequestCallback>;
let nextId: number;

beforeEach(() => {
  frames = new Map();
  nextId = 1;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextId++;
    frames.set(id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function runFrame() {
  const [entry] = [...frames.entries()];
  if (!entry) return;
  frames.delete(entry[0]);
  act(() => {
    entry[1](0);
  });
}

let renders = 0;
let api: ReturnType<typeof useStreamedText>;

function Probe() {
  api = useStreamedText();
  renders += 1;
  useEffect(() => undefined);
  return <p data-testid="out">{api.text}</p>;
}

describe('useStreamedText', () => {
  beforeEach(() => {
    renders = 0;
  });

  it('renders once per frame no matter how many tokens arrive', () => {
    render(<Probe />);
    const before = renders;
    act(() => {
      for (let i = 0; i < 200; i += 1) api.push('x');
    });
    expect(renders).toBe(before);
    expect(screen.getByTestId('out')).toHaveTextContent('');
    runFrame();
    expect(screen.getByTestId('out').textContent).toBe('x'.repeat(200));
    expect(renders).toBe(before + 1);
  });

  it('keeps appending across frames', () => {
    render(<Probe />);
    act(() => api.push('Xin '));
    runFrame();
    act(() => api.push('chào'));
    runFrame();
    expect(screen.getByTestId('out')).toHaveTextContent('Xin chào');
  });

  it('reset clears the text and any tokens still waiting for a frame', () => {
    render(<Probe />);
    act(() => api.push('cũ'));
    runFrame();
    act(() => {
      api.push('chưa hiện');
      api.reset();
    });
    runFrame();
    expect(screen.getByTestId('out').textContent).toBe('');
  });

  it('cancels the pending frame on unmount so nothing updates a dead component', () => {
    const { unmount } = render(<Probe />);
    act(() => api.push('x'));
    expect(frames.size).toBe(1);
    unmount();
    expect(frames.size).toBe(0);
  });
});
