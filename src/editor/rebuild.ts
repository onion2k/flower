/**
 * When an edit becomes a new piece on screen.
 *
 * Typing and scrubbing want opposite things. A half-typed word is a sketch that
 * does not compile, so typing waits for a pause and is built once. A number
 * being dragged is a whole sketch at every step, and the point of dragging it
 * is to watch the piece follow: made to wait for a pause it did not move at all
 * until the hand stopped, since each step put the pause off again.
 *
 * So a scrub is built at once, and no more than once a frame. Nothing waits for
 * the GPU to finish a piece before the next is built. That was tried, and it
 * brought the chess set down from 47 pieces a second to 7 and drew each no
 * sooner: the browser already holds the frames back when the GPU is behind.
 */
export interface RebuildOptions {
  /** Read the source as it stands and put the piece on screen. */
  build: () => void;
  /** Call back at the next frame: `requestAnimationFrame`, or a test's own. */
  frame: (then: () => void) => void;
}

/** How long typing has to pause before the sketch is built, in milliseconds. */
export const TYPING_PAUSE = 120;

export function rebuilder({ build, frame }: RebuildOptions) {
  let pause: ReturnType<typeof setTimeout> | undefined;
  /** This frame's piece has been built, or is about to be. */
  let taken = false;
  /** The number has moved since that piece was asked for. */
  let moved = false;

  const next = () => {
    taken = false;
    if (moved) scrubbed();
  };
  const run = () => {
    moved = false;
    // a build that throws must not leave the next step of the drag waiting for ever
    try { build(); } finally { frame(next); }
  };

  function scrubbed() {
    clearTimeout(pause);
    if (taken) { moved = true; return; }
    taken = true;
    // after the edit rather than inside it, since building reports back into
    // the editor, and still ahead of the frame the edit is part of
    queueMicrotask(run);
  }

  function typed() {
    clearTimeout(pause);
    pause = setTimeout(build, TYPING_PAUSE);
  }

  return { typed, scrubbed };
}
