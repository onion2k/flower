import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rebuilder } from '../rebuild';

/** A page whose frames come when the test says so. */
function bench(build = vi.fn()) {
  let due: Array<() => void> = [];
  const edits = rebuilder({ build, frame: (then) => { due.push(then); } });
  const nextFrame = async () => { const now = due; due = []; now.forEach((then) => then()); await settle(); };
  return { build, edits, nextFrame };
}
/** Let what was queued behind the current event, and behind a promise, run. */
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('rebuilder: typing', () => {
  it('waits for a pause, and builds once for a burst', async () => {
    const { build, edits } = bench();
    for (let i = 0; i < 5; i++) { edits.typed(); await vi.advanceTimersByTimeAsync(100); }
    expect(build).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(20);
    expect(build).toHaveBeenCalledTimes(1);
  });
});

describe('rebuilder: scrubbing', () => {
  it('builds on the first step of a drag, without a pause', async () => {
    const { build, edits } = bench();
    edits.scrubbed();
    // never inside the edit itself: the editor is still telling its listeners
    expect(build).not.toHaveBeenCalled();
    await settle();
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('goes on building through a drag that never pauses, a piece a frame', async () => {
    const { build, nextFrame, edits } = bench();
    for (let i = 1; i <= 10; i++) {
      edits.scrubbed();
      await vi.advanceTimersByTimeAsync(16);
      await nextFrame();
      expect(build).toHaveBeenCalledTimes(i);
    }
  });

  it('builds once for the steps that share a frame, and then for where they ended', async () => {
    const { build, nextFrame, edits } = bench();
    for (let i = 0; i < 6; i++) { edits.scrubbed(); await settle(); }
    expect(build).toHaveBeenCalledTimes(1);
    await nextFrame();
    expect(build).toHaveBeenCalledTimes(2);
    // nothing has moved since, so nothing more is built
    await nextFrame();
    await vi.advanceTimersByTimeAsync(500);
    expect(build).toHaveBeenCalledTimes(2);
  });

  it('takes over from a build that typing had waiting', async () => {
    const { build, edits } = bench();
    edits.typed();
    edits.scrubbed();
    await vi.advanceTimersByTimeAsync(500);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('is not stopped by a build that throws', async () => {
    const build = vi.fn().mockImplementationOnce(() => { throw new Error('a mesh that cannot be made'); });
    const { nextFrame, edits } = bench(build);
    // what a microtask throws goes to the window; caught here so it can be seen to
    const thrown = vi.fn();
    vi.stubGlobal('queueMicrotask', (run: () => void) => { Promise.resolve().then(run).catch(thrown); });
    edits.scrubbed();
    await settle();
    expect(thrown).toHaveBeenCalledTimes(1);
    await nextFrame();
    edits.scrubbed();
    await settle();
    expect(build).toHaveBeenCalledTimes(2);
  });
});
