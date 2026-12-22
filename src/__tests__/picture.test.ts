// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PictureOptions } from 'artshape-render/render/viewer';
import { savePicture } from '../picture';

// jsdom has the element and not what opens it
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
});
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals(); });

const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

/** A viewer whose picture is made when the test says so, and what the page was given to keep. */
function bench() {
  let asked: PictureOptions = {};
  let finish!: (png: Blob) => void, fail!: (why: unknown) => void;
  const viewer = {
    picture: vi.fn((options: PictureOptions = {}) => new Promise<Blob>((ok, no) => {
      asked = options;
      finish = ok;
      fail = no;
      options.signal?.addEventListener('abort', () => no(options.signal!.reason));
    })),
  };
  const kept: Array<{ name: string; png: Blob }> = [];
  const keep = (name: string, png: Blob) => { kept.push({ name, png }); };
  const dialog = () => document.querySelector('dialog');
  const button = () => dialog()!.querySelector('button')!;
  return { viewer, kept, keep, dialog, button, asked: () => asked, finish: (png: Blob) => finish(png), fail: (why: unknown) => fail(why) };
}

describe('save picture', () => {
  it('asks for a large picture, says how far it is, and keeps it under the name of the piece', async () => {
    const b = bench();
    const saved = savePicture(b.viewer, 'rosette', b.keep);
    expect(b.dialog()!.open, 'the page is out of reach while it is made').toBe(true);
    expect(b.asked().longEdge).toBeGreaterThanOrEqual(3840);
    const bar = b.dialog()!.querySelector('progress')!;
    b.asked().onProgress!(0.42);
    expect(bar.value).toBeCloseTo(0.42);
    expect(b.dialog()!.textContent).toContain('42%');
    const png = new Blob(['png'], { type: 'image/png' });
    b.finish(png);
    await saved;
    expect(b.kept).toEqual([{ name: 'rosette.png', png }]);
    expect(b.dialog(), 'nothing left behind').toBeNull();
  });

  it('is called off by the button, and keeps nothing', async () => {
    const b = bench();
    const saved = savePicture(b.viewer, 'rosette', b.keep);
    b.button().click();
    await saved;
    expect(b.asked().signal!.aborted).toBe(true);
    expect(b.kept).toEqual([]);
    expect(b.dialog()).toBeNull();
  });

  it('is called off by Escape, which a dialog tells as a cancel', async () => {
    const b = bench();
    const saved = savePicture(b.viewer, 'rosette', b.keep);
    b.dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }));
    await saved;
    expect(b.asked().signal!.aborted).toBe(true);
    expect(b.kept).toEqual([]);
    expect(b.dialog()).toBeNull();
  });

  it('keeps nothing when it is called off as the last of it lands', async () => {
    const b = bench();
    const saved = savePicture(b.viewer, 'rosette', b.keep);
    b.finish(new Blob(['png']));
    b.button().click();
    await saved;
    expect(b.kept).toEqual([]);
  });

  it('says why when it cannot be made, until it has been read', async () => {
    const b = bench();
    const saved = savePicture(b.viewer, 'rosette', b.keep);
    b.fail(new Error('the path tracer could not be loaded'));
    await settle();
    expect(b.dialog()!.open).toBe(true);
    expect(b.dialog()!.textContent).toContain('the path tracer could not be loaded');
    expect(b.dialog()!.querySelector('progress')).toBeNull();
    expect(b.button().textContent).toBe('close');
    b.button().click();
    await saved;
    expect(b.kept).toEqual([]);
    expect(b.dialog()).toBeNull();
  });
});
