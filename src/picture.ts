import type { Viewer } from 'artshape-render/render/viewer';

/**
 * The longest side of a saved picture, in pixels: a 4K screen's, and a third
 * of a metre in print. What it costs is in ROADMAP.md.
 */
const LONG_EDGE = 3840;
/**
 * Samples a pixel: half what a trace on the page runs to, over two to four
 * times the pixels, so that the same work goes into any one part of the view.
 */
const SAMPLES = 512;

/** Hand the browser a file to keep. */
export function download(name: string, contents: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(contents);
  a.download = name;
  a.click();
  // not at once: a browser may not have begun to read a large file by the time the click returns
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

/**
 * Make a picture of the view and keep it as `<name>.png`.
 *
 * It takes long enough to be told how far it is, and to be called off. The
 * dialog is a modal one because a change made to the piece meanwhile would
 * begin the picture again: the page is put out of reach until it is done.
 * Resolves once the picture has been kept, called off, or found impossible
 * and the reason read.
 */
export async function savePicture(viewer: Pick<Viewer, 'picture'>, name: string, keep = download): Promise<void> {
  const off = new AbortController();
  const dialog = document.createElement('dialog');
  dialog.className = 'picture';
  dialog.setAttribute('aria-label', 'Save picture');
  const what = document.createElement('p');
  what.textContent = 'Tracing the picture…';
  const bar = document.createElement('progress');
  bar.max = 1;
  bar.value = 0;
  const button = document.createElement('button');
  button.textContent = 'cancel';
  dialog.append(what, bar, button);
  document.body.append(dialog);

  // Escape closes a modal dialog by itself, and says so with `cancel`
  const dismissed = new Promise<void>((ok) => {
    const dismiss = () => { off.abort(); ok(); };
    button.addEventListener('click', dismiss);
    dialog.addEventListener('cancel', dismiss);
  });
  dialog.showModal();
  try {
    const png = await viewer.picture({
      longEdge: LONG_EDGE,
      samples: SAMPLES,
      signal: off.signal,
      onProgress: (far) => {
        bar.value = far;
        what.textContent = `Tracing the picture… ${Math.floor(far * 100)}%`;
      },
    });
    if (!off.signal.aborted) keep(`${name}.png`, png);
  } catch (err) {
    if (!off.signal.aborted) {
      what.textContent = `No picture: ${(err as Error).message}`;
      bar.remove();
      button.textContent = 'close';
      await dismissed;
    }
  } finally {
    dialog.close();
    dialog.remove();
  }
}
