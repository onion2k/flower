import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { compile } from 'artshape-render/dsl';
import type { Assembly } from 'artshape-render/assembly/assembly';
import { blendParts, blendRequest, withBlend } from 'artshape-render/assembly/blend';
import { joinedSpans, joiner, REST } from '../joined';

/** Two wires crossing, which is a join to cast. */
const crossing = (first = '', head = 'joins cast', radius = 1.5) => `${head}
part a = wire(path: arc(radius: 12, from: -60deg, to: 60deg), radius: ${radius})
part b = wire(path: arc(radius: 12, from: -60deg, to: 60deg), radius: 1.5)
form f {
  place a
  place b at (20, 0, 0) turn 180deg${first}
}
`;

function sketch(source: string) {
  const result = compile(source);
  if (result.error) throw new Error(result.error.message);
  return result.sketch!;
}

const blended = (plain: Assembly) => withBlend(plain, blendParts(blendRequest(plain, 1, 'gold')));

interface Ask {
  assembly: Assembly; strength: number; metal: string;
  answer(out: Assembly | null): Promise<void>;
  fail(message: string): Promise<void>;
}

/**
 * A page with a blender that answers when the test says so. Its `drop` does not
 * take the question back, so that a late answer can be given and must be
 * refused by what asked.
 */
function bench() {
  const asks: Ask[] = [];
  const made = vi.fn();
  const drop = vi.fn();
  const dispose = vi.fn();
  const show = vi.fn<(joined: Assembly, plain: Assembly) => void>();
  const changed = vi.fn();
  const warn = vi.fn();
  const joins = joiner({
    blender: () => {
      made();
      return {
        ask: (assembly, strength, metal) => new Promise((resolve, reject) => {
          asks.push({
            assembly, strength, metal,
            answer: async (out) => { resolve(out); await vi.advanceTimersByTimeAsync(0); },
            fail: async (message) => { reject(new Error(message)); await vi.advanceTimersByTimeAsync(0); },
          });
        }),
        drop,
        dispose,
      };
    },
    later: (then, ms) => setTimeout(then, ms),
    cancel: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    now: () => Date.now(),
    show, changed, warn,
  });
  const build = (source: string, subject = 'Sketches:x', panel = 'gold') => {
    const s = sketch(source);
    return { plain: s.assembly, up: joins.built(subject, s.assembly, s, panel) };
  };
  return { joins, build, asks, made, drop, dispose, show, changed, warn };
}

const rest = () => vi.advanceTimersByTimeAsync(REST);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('joiner: when it asks', () => {
  it('does nothing at all for a sketch that is not cast, and makes no blender', async () => {
    const { build, joins, asks, made } = bench();
    const { plain, up } = build(crossing('', ''));
    await rest();
    expect(up).toBe(plain);
    expect(joins.status).toBeNull();
    expect(made).not.toHaveBeenCalled();
    expect(asks).toHaveLength(0);
  });

  it('puts the plain parts up at once and asks once the source has rested', async () => {
    const { build, joins, asks } = bench();
    const { plain, up } = build(crossing('', 'joins cast 0.5'));
    expect(up).toBe(plain);
    expect(joins.status).toEqual({ state: 'casting' });
    await vi.advanceTimersByTimeAsync(REST - 1);
    expect(asks).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(asks).toHaveLength(1);
    expect(asks[0].assembly).toBe(plain);
    expect(asks[0].strength).toBe(0.5);
    expect(asks[0].metal).toBe('gold');
  });

  it('passes the sketch\'s own metal over the panel\'s', async () => {
    const { build, asks } = bench();
    build(crossing('', 'joins cast\nmaterial silver'), 'Sketches:x', 'gold');
    await rest();
    expect(asks[0].metal).toBe('silver');
  });

  it('asks nothing while a number is being scrubbed, and once when it stops', async () => {
    const { build, asks } = bench();
    let last: Assembly | undefined;
    for (let i = 0; i < 20; i++) {
      last = build(crossing('', 'joins cast', 1 + i / 20)).plain;
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(asks).toHaveLength(0);
    await rest();
    expect(asks).toHaveLength(1);
    expect(asks[0].assembly).toBe(last);
  });
});

describe('joiner: which answer it takes', () => {
  it('shows the joined shape, and says how long it took', async () => {
    const { build, joins, asks, show, changed } = bench();
    const { plain } = build(crossing());
    await rest();
    await vi.advanceTimersByTimeAsync(700);
    const out = blended(plain);
    await asks[0].answer(out);
    expect(show).toHaveBeenCalledWith(out, plain);
    expect(joins.status).toEqual({ state: 'cast', seconds: 0.7 });
    expect(changed).toHaveBeenCalled();
  });

  it('refuses an answer to an older edit, and drops it at the blender', async () => {
    const { build, asks, show, drop, joins } = bench();
    const first = build(crossing()).plain;
    await rest();
    build(crossing('', 'joins cast', 2));
    expect(drop).toHaveBeenCalled();
    await asks[0].answer(blended(first));
    expect(show).not.toHaveBeenCalled();
    expect(joins.status).toEqual({ state: 'casting' });
  });

  it('drops what is in hand when the subject changes, though the new one does not compile', async () => {
    const { build, joins, asks, show, drop } = bench();
    const { plain } = build(crossing(), 'Sketches:x');
    await rest();
    joins.unbuilt('Sketches:y');
    expect(drop).toHaveBeenCalled();
    await asks[0].answer(blended(plain));
    expect(show).not.toHaveBeenCalled();
    expect(joins.status).toBeNull();
  });

  it('keeps what is in hand through a half-typed line of the same subject', async () => {
    const { build, joins, asks, show } = bench();
    const { plain } = build(crossing(), 'Sketches:x');
    await rest();
    joins.unbuilt('Sketches:x');
    await asks[0].answer(blended(plain));
    expect(show).toHaveBeenCalledTimes(1);
  });

  it('drops what is in hand when a sketch stops saying cast, or has not yet asked', async () => {
    const { build, joins, asks, show, drop } = bench();
    const { plain } = build(crossing());
    await rest();
    build(crossing('', 'joins soldered'));
    expect(drop).toHaveBeenCalled();
    expect(joins.status).toBeNull();
    await asks[0].answer(blended(plain));
    expect(show).not.toHaveBeenCalled();
    build(crossing());
    build(crossing('', ''));
    await rest();
    expect(asks).toHaveLength(1);
  });
});

describe('joiner: a piece that would join just as it has', () => {
  it('goes up joined at once when only a comment was typed', async () => {
    const { build, joins, asks } = bench();
    const first = build(crossing()).plain;
    await rest();
    const joined = blended(first);
    await asks[0].answer(joined);
    const again = build(crossing('  # a note'));
    expect(again.up).not.toBe(again.plain);
    expect(again.up.placements.map((p) => p.part.mesh)).toEqual(joined.placements.map((p) => p.part.mesh));
    expect(again.up.placements[0].origins).toEqual(again.plain.placements[0].origins);
    expect(joins.status).toEqual({ state: 'cast', seconds: 0 });
    await rest();
    expect(asks).toHaveLength(1);
  });

  it('goes back to plain parts when a number has changed', async () => {
    const { build, asks } = bench();
    const first = build(crossing()).plain;
    await rest();
    await asks[0].answer(blended(first));
    const next = build(crossing('', 'joins cast', 2));
    expect(next.up).toBe(next.plain);
    await rest();
    expect(asks).toHaveLength(2);
  });
});

describe('joiner: the panel\'s metal', () => {
  const gilt = crossing(' in silver');

  it('asks again when it changes which parts are of one metal', async () => {
    const { build, joins, asks, show } = bench();
    const { plain } = build(gilt);
    await rest();
    const out = blended(plain);
    await asks[0].answer(out);
    joins.panel('silver');
    // the joined shape no longer holds: the plain parts go back up
    expect(show).toHaveBeenLastCalledWith(plain, plain);
    expect(joins.status).toEqual({ state: 'casting' });
    await rest();
    expect(asks[1].metal).toBe('silver');
    expect(asks[1].assembly).toBe(plain);
  });

  it('leaves the screen alone when the parts are of one metal still', async () => {
    const { build, joins, asks, show } = bench();
    const { plain } = build(crossing());
    await rest();
    await asks[0].answer(blended(plain));
    joins.panel('silver');
    await rest();
    expect(show).toHaveBeenCalledTimes(1);
    expect(asks).toHaveLength(1);
  });

  it('is nothing to a sketch with a metal of its own, or one that is not cast', async () => {
    const { build, joins, asks, show, made } = bench();
    build(crossing(' in silver', 'joins cast\nmaterial gold'));
    await rest();
    joins.panel('silver');
    await rest();
    expect(asks).toHaveLength(1);
    build(crossing(' in silver', ''));
    joins.panel('gold');
    await rest();
    expect(asks).toHaveLength(1);
    expect(show).not.toHaveBeenCalled();
    expect(made).toHaveBeenCalledTimes(1);
  });
});

describe('joiner: a blend that fails', () => {
  it('leaves the plain parts up, warns once, and does not stop the next', async () => {
    const { build, joins, asks, show, warn, made } = bench();
    build(crossing());
    await rest();
    await asks[0].fail('no room');
    expect(show).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('no room');
    expect(joins.status).toEqual({ state: 'failed' });
    const { plain } = build(crossing('', 'joins cast', 2));
    await rest();
    expect(made).toHaveBeenCalledTimes(2);
    await asks[1].answer(blended(plain));
    expect(show).toHaveBeenCalledTimes(1);
  });
});

describe('joiner: settled, for a picture of the joined shape', () => {
  it('is settled at once where nothing is owed', async () => {
    const { build, joins } = bench();
    build(crossing('', ''));
    await expect(joins.settled()).resolves.toBeUndefined();
  });

  it('waits for the joined shape to be up', async () => {
    const { build, joins, asks, show } = bench();
    const { plain } = build(crossing());
    let done = false;
    void joins.settled().then(() => { done = true; });
    await rest();
    expect(done).toBe(false);
    await asks[0].answer(blended(plain));
    expect(show).toHaveBeenCalled();
    expect(done).toBe(true);
  });

  it('gives up when it is called off', async () => {
    const { build, joins } = bench();
    build(crossing());
    const off = new AbortController();
    const waiting = joins.settled(off.signal);
    off.abort(new Error('called off'));
    await expect(waiting).rejects.toThrow('called off');
  });
});

describe('joinedSpans', () => {
  it('gives the joined parts the lines of the parts they were made from', () => {
    const { assembly, partSpans } = sketch(crossing());
    const joined = blended(assembly);
    expect(joined.placements[0].part).not.toBe(assembly.placements[0].part);
    const spans = joinedSpans(assembly, joined, partSpans);
    joined.placements.forEach((p, i) => {
      expect(spans.get(p.part)).toBeDefined();
      expect(spans.get(p.part)).toEqual(partSpans.get(assembly.placements[i].part));
    });
  });
});
