import { expect } from '@playwright/test';
import { degrees, PDFDocument, StandardFonts } from 'pdf-lib';

// The OCR engine warns about two settings it does not know. That is harmless.
/** Fail a test on any console error, or any request to another site. */
export function watch(test) {
  const errors = [];
  test.beforeEach(({ page, baseURL }) => {
    errors.length = 0;
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/Parameter not found/.test(m.text()) && errors.push(m.text()));
    page.on('request', (r) => {
      if (!/^(blob|data):/.test(r.url()) && new URL(r.url()).origin !== new URL(baseURL).origin) errors.push(`outside request: ${r.url()}`);
    });
  });
  test.afterEach(() => expect(errors).toEqual([]));
  return errors;
}

/** Draw a noisy picture in the browser, so sizes behave like a real photo. */
export async function picture(page, { type = 'image/jpeg', w = 1600, h = 1200, clear = false } = {}) {
  const data = await page.evaluate(async ({ type, w, h, clear }) => {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(w, h);
    let seed = 7;
    for (let i = 0; i < w * h; i++) {
      seed = (seed * 16807) % 2147483647;
      const x = i % w;
      const y = (i / w) | 0;
      image.data[i * 4] = (x / w) * 200 + (seed % 40);
      image.data[i * 4 + 1] = (y / h) * 200 + (seed % 30);
      image.data[i * 4 + 2] = 120 + (seed % 60);
      image.data[i * 4 + 3] = clear && x < w / 2 ? 0 : 255;
    }
    ctx.putImageData(image, 0, 0);
    const blob = await canvas.convertToBlob({ type, quality: 0.95 });
    return [...new Uint8Array(await blob.arrayBuffer())];
  }, { type, w, h, clear });
  return Buffer.from(data);
}

/** Add an Exif "rotate 90 degrees" flag, as phones do. */
export function sideways(jpeg) {
  const exif = Buffer.from([0xff, 0xe1, 0, 34, ...Buffer.from('Exif'), 0, 0, 0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0]);
  return Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]);
}

export async function pdf({ pages = 3, images = [], label = 'Page' } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([400 + i * 10, 600]);
    page.drawText(`${label} ${i + 1}`, { x: 40, y: 540, size: 28, font });
    const image = images[i];
    if (!image) continue;
    const embedded = image.type === 'image/png' ? await doc.embedPng(image.data) : await doc.embedJpg(image.data);
    page.drawImage(embedded, { x: 40, y: 100, width: 320, height: 240 });
  }
  if (pages > 1) doc.getPage(1).setRotation(degrees(90));
  return Buffer.from(await doc.save());
}

export const upload = (page, files) => page.locator('input[type=file]').first().setInputFiles(
  files.map(({ name, type, data }) => ({ name, mimeType: type, buffer: data })),
);

export async function download(page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: /^Download/ }).click()]);
  const chunks = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  return { name: file.suggestedFilename(), data: Buffer.concat(chunks) };
}

/** Decode in a real browser and sample colours: proof the output opens. */
export const inspect = (page, data, type) => page.evaluate(async ({ bytes, type }) => {
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type }));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0);
  const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
  return { w: bitmap.width, h: bitmap.height, first: at(2, 2), last: at(bitmap.width - 3, bitmap.height - 3) };
}, { bytes: [...data], type });
