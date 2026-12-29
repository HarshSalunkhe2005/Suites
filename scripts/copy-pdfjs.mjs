// PDF.js loads fonts, character maps and decoders at run time. Serve our own
// copy so the app never needs another server, and works offline.
import { cp, rm } from 'node:fs/promises';

const from = new URL('../node_modules/pdfjs-dist/', import.meta.url);
const to = new URL('../public/pdfjs/', import.meta.url);
await rm(to, { recursive: true, force: true });
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  await cp(new URL(dir, from), new URL(dir, to), {
    recursive: true,
    // The scripting sandbox runs JavaScript found inside PDFs. We never use it.
    filter: (path) => !/quickjs/i.test(path),
  });
}
