import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEADERS } from '../security-headers.mjs';
import {
  jpegChannels, jpegOrientation, looksLikePdf, stripJpegMetadata, undoPngPredictor,
} from '../src/engine/bytes';
import { baseName, formatSize, parsePages, safeName, uniqueNames } from '../src/engine/names';

const u8 = (...n) => new Uint8Array(n);
const text = (s) => new TextEncoder().encode(s);

// Smallest useful JPEG: Exif orientation 6, Adobe marker, 3-channel frame, scan.
const exif = [0xff, 0xe1, 0, 34, ...text('Exif'), 0, 0, 0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0];
const adobe = [0xff, 0xee, 0, 4, 1, 2];
const frame = [0xff, 0xc0, 0, 11, 8, 0, 1, 0, 1, 3, 1, 0, 0];
const jpeg = u8(0xff, 0xd8, ...exif, ...adobe, ...frame, 0xff, 0xda, 0, 2, 9, 9, 0xff, 0xd9);

describe('names', () => {
  it('keeps dots inside a name', () => expect(baseName('trip.v2.jpg')).toBe('trip.v2'));
  it('leaves dotfiles alone', () => expect(baseName('.env')).toBe('.env'));
  it.each([
    ['../../etc/passwd', '-..-etc-passwd'],
    ['a<b>:c|d?*"', 'a-b--c-d---'],
    ['photo\u202Egnp.exe', 'photognp.exe'],
    ['con', 'suites'], ['   ...  ', 'suites'], ['', 'suites'],
    ['आजोबा फोटो', 'आजोबा फोटो'],
  ])('cleans %j', (input, output) => expect(safeName(input)).toBe(output));
  it('numbers repeats without regard to case', () =>
    expect(uniqueNames(['a.jpg', 'A.jpg', 'a.jpg'])).toEqual(['a.jpg', 'A (2).jpg', 'a (3).jpg']));
  it('formats sizes', () => expect([512, 1536, 1048576, 209715200].map(formatSize)).toEqual(['512 B', '1.5 KB', '1.0 MB', '200 MB']));
});

describe('page ranges', () => {
  it('reads and sorts', () => expect(parsePages('5, 1-3,2', 6)).toEqual([0, 1, 2, 4]));
  it.each(['', '0', '7', '3-1', 'a', '1-', '1,,2', '1-99999999999'])('rejects %j', (t) => expect(parsePages(t, 6)).toBeNull());
});

describe('bytes', () => {
  it('spots PDFs by content', () => {
    expect(looksLikePdf(text('junk\n%PDF-1.7 ...'))).toBe(true);
    expect(looksLikePdf(text('<html>not a pdf</html>'))).toBe(false);
    expect(looksLikePdf(u8())).toBe(false);
  });
  it('reads JPEG facts', () => {
    expect(jpegChannels(jpeg)).toBe(3);
    expect(jpegOrientation(jpeg)).toBe(6);
  });
  it('strips Exif but keeps the Adobe marker and picture', () => {
    const out = stripJpegMetadata(jpeg);
    expect(jpegOrientation(out)).toBe(1);
    expect([...out]).toEqual([0xff, 0xd8, ...adobe, ...frame, 0xff, 0xda, 0, 2, 9, 9, 0xff, 0xd9]);
  });
  it('survives cut-off JPEGs', () => {
    for (let i = 0; i < jpeg.length; i++) {
      const part = jpeg.slice(0, i);
      expect(() => [jpegOrientation(part), jpegChannels(part), stripJpegMetadata(part)]).not.toThrow();
    }
  });
  it('undoes every PNG filter', () => {
    const rows = u8(0, 10, 20, 1, 5, 5, 2, 1, 1, 3, 2, 2, 4, 1, 1);
    expect([...undoPngPredictor(rows, 2, 5, 1)]).toEqual([10, 20, 5, 10, 6, 11, 5, 10, 6, 11]);
    expect(undoPngPredictor(u8(0, 1), 2, 5, 1)).toBeNull();
    expect(undoPngPredictor(u8(9, 1, 1), 2, 1, 1)).toBeNull();
  });
});

it('netlify.toml sends the headers that were tested', () => {
  const toml = readFileSync('netlify.toml', 'utf8');
  for (const [name, value] of Object.entries(HEADERS)) expect(toml).toContain(`${name} = "${value}"`);
});
