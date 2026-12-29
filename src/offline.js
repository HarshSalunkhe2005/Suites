/* global __PDFJS_CACHE__ */

/** Store PDF.js fonts, character maps and decoders, so PDFs also open offline. */
export async function storePdfData() {
  if (!('caches' in window)) return;
  const cache = await caches.open(__PDFJS_CACHE__);
  const base = `${import.meta.env.BASE_URL}pdfjs/`;
  if (await cache.match(`${base}files.json`)) return;
  const list = await fetch(`${base}files.json`);
  if (!list.ok) return;
  await cache.addAll((await list.clone().json()).map((name) => base + name));
  // Last, so a half-finished download is tried again next time.
  await cache.put(`${base}files.json`, list);
  for (const name of await caches.keys()) {
    if (name.startsWith('pdfjs-') && name !== __PDFJS_CACHE__) await caches.delete(name);
  }
}
