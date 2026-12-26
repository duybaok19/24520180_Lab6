import { describe, expect, it, vi } from 'vitest';
import { createFrameBatcher } from './frameBatcher';

function setup() {
  const frames = new Map<number, () => void>();
  let nextId = 1;
  const schedule = vi.fn((callback: () => void) => {
    const id = nextId++;
    frames.set(id, callback);
    return id;
  });
  const cancel = vi.fn((id: number) => {
    frames.delete(id);
  });
  const onFlush = vi.fn<(chunk: string) => void>();
  const runFrame = () => {
    const [entry] = [...frames.entries()];
    if (!entry) return;
    frames.delete(entry[0]);
    entry[1]();
  };
  return { batcher: createFrameBatcher({ schedule, cancel, onFlush }), schedule, cancel, onFlush, runFrame, frames };
}

describe('createFrameBatcher', () => {
  it('turns many tokens into a single update per frame', () => {
    const { batcher, schedule, onFlush, runFrame } = setup();
    for (let i = 0; i < 100; i += 1) batcher.push(`t${i} `);
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(onFlush).not.toHaveBeenCalled();
    runFrame();
    expect(onFlush).toHaveBeenCalledTimes(1);
    expect(onFlush.mock.calls[0]?.[0]).toBe(Array.from({ length: 100 }, (_, i) => `t${i} `).join(''));
  });

  it('schedules a new frame for tokens that arrive after a flush', () => {
    const { batcher, schedule, onFlush, runFrame } = setup();
    batcher.push('a');
    runFrame();
    batcher.push('b');
    expect(schedule).toHaveBeenCalledTimes(2);
    runFrame();
    expect(onFlush.mock.calls.map((c) => c[0])).toEqual(['a', 'b']);
  });

  it('does not flush an empty buffer', () => {
    const { batcher, onFlush } = setup();
    batcher.flushNow();
    expect(onFlush).not.toHaveBeenCalled();
  });

  it('flushNow delivers the buffer at once and cancels the pending frame', () => {
    const { batcher, onFlush, cancel, frames } = setup();
    batcher.push('x');
    batcher.push('y');
    batcher.flushNow();
    expect(onFlush).toHaveBeenCalledWith('xy');
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
  });

  it('dispose cancels the pending frame and drops the buffered tokens', () => {
    const { batcher, onFlush, cancel, frames } = setup();
    batcher.push('x');
    batcher.dispose();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
    expect(onFlush).not.toHaveBeenCalled();
    batcher.push('late');
    expect(frames.size).toBe(0);
  });
});
