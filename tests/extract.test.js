import { describe, expect, it } from 'vitest';
import { toBlocks, toLines, toMarkdown } from '../src/engine/extract';
import { parseGroups } from '../src/engine/names';

const item = (str, x, y, size = 10, width = str.length * 5) => ({ str, width, transform: [size, 0, 0, size, x, y], fontName: 'f' });

describe('page ranges', () => {
  it('keeps each part apart and in order', () => {
    expect(parseGroups('4, 1-2', 5)).toEqual([[3], [0, 1]]);
    expect(parseGroups('0-2', 5)).toBe(null);
    expect(parseGroups('', 5)).toBe(null);
  });
});

describe('text from a PDF', () => {
  it('joins pieces of one word, and spaces real gaps', () => {
    expect(toLines([item('Hel', 0, 100), item('lo', 15, 100), item('you', 29, 100)])[0].cells[0].text).toBe('Hello you');
  });
  it('starts a new paragraph after a gap', () => {
    const lines = toLines([item('one', 0, 100), item('two', 0, 88), item('three', 0, 50)]);
    expect(toBlocks(lines, 10).map((b) => b.text)).toEqual(['one two', 'three']);
  });
  it('does not let plain text become Markdown', () => {
    expect(toMarkdown([{ type: 'paragraph', text: '1. a # b' }, { type: 'paragraph', text: '# c *d*' }])).toBe('1\\. a # b\n\n\\# c \\*d\\*\n');
  });
});
