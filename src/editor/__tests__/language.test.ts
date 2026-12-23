import { describe, expect, it } from 'vitest';
import { sketchLanguage } from '../language';

/** Each word of a line with the colour it is given. */
function coloured(source: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  sketchLanguage.parser.parse(source).iterate({
    enter: (node) => { if (node.from !== 0 || node.to !== source.length) out.push([source.slice(node.from, node.to), node.name]); },
  });
  return out;
}

describe('the sketch language: joins', () => {
  it('colours "joins" as a statement, and "cast" and "soldered" as words of it', () => {
    expect(coloured('joins cast 0.5')).toEqual([['joins', 'keyword'], ['cast', 'modifier'], ['0.5', 'number']]);
    expect(coloured('joins soldered')).toEqual([['joins', 'keyword'], ['soldered', 'modifier']]);
  });
});
