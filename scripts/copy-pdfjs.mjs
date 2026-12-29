// PDF.js loads fonts, character maps and decoders at run time. Serve our own
// copy so the app never needs another server, and works offline.
import { cp, readdir, rm, writeFile } from 'node:fs/promises';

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

// The page reads this list to store every file for offline use.
const files = [];
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  for (const name of await readdir(new URL(`${dir}/`, to))) files.push(`${dir}/${name}`);
}
await writeFile(new URL('files.json', to), JSON.stringify(files));
