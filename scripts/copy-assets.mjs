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

// Text recognition: the program and its language data, only fetched when used.
const modules = new URL('../node_modules/', import.meta.url);
const ocr = new URL('../public/ocr/', import.meta.url);
await rm(ocr, { recursive: true, force: true });
await cp(new URL('tesseract.js/dist/worker.min.js', modules), new URL('worker.min.js', ocr));
for (const build of ['', '-simd', '-relaxedsimd']) {
  const name = `tesseract-core${build}-lstm.wasm.js`;
  await cp(new URL(`tesseract.js-core/${name}`, modules), new URL(`core/${name}`, ocr));
}
for (const language of ['eng', 'hin', 'mar']) {
  const name = `${language}.traineddata.gz`;
  await cp(new URL(`@tesseract.js-data/${language}/4.0.0_best_int/${name}`, modules), new URL(`lang/${name}`, ocr));
}
