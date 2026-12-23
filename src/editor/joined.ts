/**
 * When a cast sketch's joined shape is asked for, and which answer is taken.
 *
 * The plain parts go up as soon as a sketch compiles, as they always have.
 * Casting them into each other takes from a fifth of a second to several, so
 * it is asked of a worker once the source has rested, and the answer replaces
 * the plain parts if the piece it was made from is still the one on screen.
 *
 * Nothing here touches the page or the GPU: the blender, the timers and the
 * clock are handed in, and the page is told what to put up.
 */
import type { Assembly } from 'artshape-render/assembly/assembly';
import { blendRequest, withBlend, type BlendRequest } from 'artshape-render/assembly/blend';
import type { Blender } from 'artshape-render/assembly/blend.client';
import type { Part } from 'artshape-render/parts/types';
import type { Span } from 'artshape-render/dsl/lexer';
import type { Mesh } from 'artshape-render/mesh/types';

/**
 * How long the source has to rest before the joined shape is asked for, in
 * milliseconds. A dragged number steps each time the pointer has moved a few
 * pixels, and a careful hand leaves a couple of hundred milliseconds between
 * two of them; typing has already paused for 120 before it built. This is
 * longer than the gaps in a drag, and short beside the blend it holds back.
 */
export const REST = 300;

export type JoinStatus =
  | { state: 'casting' }
  | { state: 'cast'; seconds: number }
  | { state: 'failed' };

export interface JoinerOptions {
  /** Made when the first cast sketch asks, and not before. */
  blender: () => Blender;
  later: (then: () => void, ms: number) => unknown;
  cancel: (handle: unknown) => void;
  now: () => number;
  /** Put a shape up in place of the one on screen: the joined one, or the plain one again. */
  show: (shape: Assembly, plain: Assembly) => void;
  /** The status moved on after the call that began it had returned. */
  changed: () => void;
  warn: (message: string) => void;
}

/** What a compiled sketch says that bears on its joins; a subject that is not a sketch says neither. */
export interface Said {
  cast?: number;
  metal?: string;
}

interface Piece {
  subject: string;
  plain: Assembly;
  strength: number;
  /** The sketch's own metal, which the panel's does not override. */
  own?: string;
  /** What the parts with no metal of their own are taken to be: the sketch's, or else the panel's. */
  metal: string;
  request: BlendRequest;
  /** What is on the screen is the joined shape. */
  joined: boolean;
}

/** The last answer, and what it answered. */
interface Kept {
  request: BlendRequest;
  meshes: Mesh[];
  of: Int32Array;
  seconds: number;
}

export function joiner(options: JoinerOptions) {
  let blender: Blender | null = null;
  let piece: Piece | null = null;
  let kept: Kept | null = null;
  let status: JoinStatus | null = null;
  let timer: unknown;
  /** The number of the ask in hand; an answer with another is nobody's. */
  let token = 0;
  let asking = false;
  /** An ask is waiting for the source to rest, or for its answer. */
  let owing = false;
  let waiters: Array<() => void> = [];

  function stop() {
    if (timer !== undefined) options.cancel(timer);
    timer = undefined;
    token++;
    if (asking) blender?.drop();
    asking = false;
    owing = false;
  }

  function done() {
    owing = false;
    const now = waiters;
    waiters = [];
    now.forEach((then) => then());
  }

  function ask() {
    const wanted = piece!;
    const mine = ++token;
    const started = options.now();
    timer = undefined;
    asking = true;
    new Promise<Assembly | null>((answer) => {
      blender ??= options.blender();
      answer(blender.ask(wanted.plain, wanted.strength, wanted.metal));
    }).then((shape) => {
      if (mine !== token) return;
      asking = false;
      if (!shape) { status = null; }
      else {
        const seconds = (options.now() - started) / 1000;
        kept = { request: wanted.request, ...meshesOf(wanted.plain, shape), seconds };
        status = { state: 'cast', seconds };
        wanted.joined = true;
        options.show(shape, wanted.plain);
      }
      options.changed();
      done();
    }, (error: unknown) => {
      if (mine !== token) return;
      asking = false;
      // a worker that has failed may not answer again: the next ask has a new one
      blender?.dispose();
      blender = null;
      status = { state: 'failed' };
      options.warn(`the parts could not be cast together: ${error instanceof Error ? error.message : String(error)}`);
      options.changed();
      done();
    });
  }

  /** Take up a new piece: what was in hand is for another, and is let go. */
  function take(next: Omit<Piece, 'metal' | 'request' | 'joined'>, metal: string): Assembly {
    stop();
    const request = blendRequest(next.plain, next.strength, metal);
    piece = { ...next, metal, request, joined: false };
    if (kept && sameBlend(kept.request, request)) {
      status = { state: 'cast', seconds: kept.seconds };
      piece.joined = true;
      done();
      return withBlend(next.plain, { meshes: kept.meshes, of: kept.of, lookups: 0, triangles: 0, ms: 0 });
    }
    status = { state: 'casting' };
    owing = true;
    timer = options.later(ask, REST);
    return next.plain;
  }

  return {
    get status() { return status; },

    /** A build has compiled: what to put up now. */
    built(subject: string, plain: Assembly, said: Said, panel: string): Assembly {
      if (said.cast === undefined) {
        stop();
        piece = null;
        status = null;
        done();
        return plain;
      }
      return take({ subject, plain, strength: said.cast, own: said.metal }, said.metal ?? panel);
    },

    /**
     * A build that did not compile leaves the last piece up, and what is in
     * hand is still for it, unless the subject is another one now.
     */
    unbuilt(subject: string) {
      if (!piece || piece.subject === subject) return;
      stop();
      piece = null;
      status = null;
      done();
      options.changed();
    },

    /** The panel's metal has changed, which may change which parts are of one metal. */
    panel(metal: string) {
      if (!piece || piece.own !== undefined) return;
      if (sameBlend(piece.request, blendRequest(piece.plain, piece.strength, metal))) {
        piece.metal = metal;
        return;
      }
      const wasJoined = piece.joined;
      const shape = take(piece, metal);
      if (wasJoined || shape !== piece!.plain) options.show(shape, piece!.plain);
      options.changed();
    },

    /** Resolves once nothing is owed: the joined shape is up, or there is to be none. */
    settled(signal?: AbortSignal): Promise<void> {
      if (signal?.aborted) return Promise.reject(signal.reason);
      if (!owing) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const calledOff = () => reject(signal!.reason);
        signal?.addEventListener('abort', calledOff, { once: true });
        waiters.push(() => { signal?.removeEventListener('abort', calledOff); resolve(); });
      });
    },
  };
}

/** The meshes an answer put in, and which placement took which: enough to put them in again. */
function meshesOf(plain: Assembly, joined: Assembly): { meshes: Mesh[]; of: Int32Array } {
  const meshes: Mesh[] = [];
  const at = new Map<Mesh, number>();
  const of = Int32Array.from(joined.placements, (p, i) => {
    if (p.part === plain.placements[i].part) return -1;
    let index = at.get(p.part.mesh);
    if (index === undefined) { index = meshes.push(p.part.mesh) - 1; at.set(p.part.mesh, index); }
    return index;
  });
  return { meshes, of };
}

/**
 * Whether two pieces would be cast into the very same shape: all that the
 * worker reads is the same. A metal counts only for which parts share it, so
 * a piece all of gold joins as it would all of silver.
 */
function sameBlend(a: BlendRequest, b: BlendRequest): boolean {
  if (a.strength !== b.strength || a.meshes.length !== b.meshes.length || a.placements.length !== b.placements.length) return false;
  if (a.meshes.some((mesh, i) => mesh !== b.meshes[i])) return false;
  const written = (request: BlendRequest) => {
    const metals: string[] = [];
    return JSON.stringify(request.placements.map((p) => {
      if (!metals.includes(p.metal)) metals.push(p.metal);
      return [p.mesh, Array.from(p.matrix), p.casts, metals.indexOf(p.metal), p.anchors, p.ends];
    }));
  };
  return written(a) === written(b);
}

/** The source spans of a joined shape's parts: those of the parts they were made from. */
export function joinedSpans(plain: Assembly, joined: Assembly, spans: Map<Part, Span>): Map<Part, Span> {
  const out = new Map(spans);
  joined.placements.forEach((p, i) => {
    const span = spans.get(plain.placements[i].part);
    if (span) out.set(p.part, span);
  });
  return out;
}
