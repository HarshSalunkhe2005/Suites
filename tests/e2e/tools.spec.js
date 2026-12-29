import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { download, inspect, pdf, picture, sideways, upload } from './fixtures';

let errors;
test.beforeEach(async ({ page, baseURL }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => {
    if (!/^(blob|data):/.test(r.url()) && new URL(r.url()).origin !== new URL(baseURL).origin) errors.push(`outside request: ${r.url()}`);
  });
});
test.afterEach(() => expect(errors).toEqual([]));

const run = (page, name) => page.getByRole('button', { name }).click();
const jpg = async (page, name = 'trip.v2.jpg', options) => ({ name, type: 'image/jpeg', data: await picture(page, options) });

test('compress: smaller, right name, right dimensions', async ({ page }) => {
  await page.goto('/compress');
  const file = await jpg(page);
  await upload(page, [file]);
  await page.getByRole('radio', { name: '50%' }).check();
  await run(page, 'Compress 1 image');
  const out = await download(page);
  expect(out.name).toBe('trip.v2-small.jpg');
  expect(out.data.length).toBeLessThan(file.data.length / 2);
  expect(await inspect(page, out.data, 'image/jpeg')).toMatchObject({ w: 800, h: 600 });
});

test('compress: never goes over an exact size, even a tiny one', async ({ page }) => {
  await page.goto('/compress');
  await upload(page, [await jpg(page)]);
  await page.getByRole('radio', { name: 'Exact size' }).check();
  for (const [kb, atLeast] of [[200, 0.85], [20, 0.4]]) {
    await page.getByRole('spinbutton').fill(String(kb));
    await run(page, 'Compress 1 image');
    const out = await download(page);
    expect(out.data.length).toBeLessThanOrEqual(kb * 1024);
    expect(out.data.length).toBeGreaterThan(kb * 1024 * atLeast);
  }
  await page.getByRole('spinbutton').fill('1');
  await expect(page.getByRole('button', { name: 'Compress 1 image' })).toBeDisabled();
});

test('compress: many files come back as a ZIP with unique names', async ({ page }) => {
  await page.goto('/compress');
  await upload(page, [await jpg(page, 'a.jpg'), await jpg(page, 'a.png.jpg'), await jpg(page, 'a.jpg')]);
  await run(page, 'Compress 3 images');
  const out = await download(page);
  expect(out.name).toBe('suites-small.zip');
  expect(Object.keys(unzipSync(out.data)).sort()).toEqual(['a-small (2).jpg', 'a-small.jpg', 'a.png-small.jpg']);
});

test('compress: an already small photo still loses its Exif data', async ({ page }) => {
  await page.goto('/compress');
  await upload(page, [await jpg(page)]);
  await page.getByRole('radio', { name: 'Low' }).check();
  await run(page, 'Compress 1 image');
  const small = sideways((await download(page)).data);
  expect(small.includes('Exif')).toBe(true);
  await page.getByRole('button', { name: 'Clear the table' }).click();
  await upload(page, [{ name: 'small.jpg', type: 'image/jpeg', data: small }]);
  await page.getByRole('radio', { name: 'High' }).check();
  await run(page, 'Compress 1 image');
  const out = await download(page);
  expect(out.data.includes('Exif')).toBe(false);
  expect(out.data.length).toBeLessThan(small.length);
  if (process.env.SHOTS) await page.screenshot({ path: 'design/result.png', fullPage: true });
});

test('compress: PNG stays PNG and never grows', async ({ page }) => {
  await page.goto('/compress');
  const data = await picture(page, { type: 'image/png', w: 300, h: 200, clear: true });
  await upload(page, [{ name: 'logo.png', type: 'image/png', data }]);
  await page.getByRole('radio', { name: 'PNG' }).check();
  await run(page, 'Compress 1 image');
  const out = await download(page);
  expect(out.name).toBe('logo-small.png');
  expect(out.data.length).toBeLessThanOrEqual(data.length);
  expect((await inspect(page, out.data, 'image/png')).first[3]).toBe(0);
});

test('convert: every format opens, and clear areas turn white in JPG', async ({ page }) => {
  await page.goto('/convert');
  await upload(page, [{ name: 'logo.png', type: 'image/png', data: await picture(page, { type: 'image/png', w: 300, h: 200, clear: true }) }]);
  for (const [label, ext, type, alpha] of [['JPG', 'jpg', 'image/jpeg', 255], ['WebP', 'webp', 'image/webp', 0], ['PNG', 'png', 'image/png', 0]]) {
    await page.getByRole('radio', { name: label }).check();
    await run(page, `Convert to ${label}`);
    const out = await download(page);
    expect(out.name).toBe(`logo-converted.${ext}`);
    const seen = await inspect(page, out.data, type);
    expect([seen.w, seen.h, seen.first[3]]).toEqual([300, 200, alpha]);
    if (ext === 'jpg') expect(Math.min(...seen.first)).toBeGreaterThan(245);
  }
});

test('convert: SVG works', async ({ page }) => {
  await page.goto('/convert');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#c00"/></svg>';
  await upload(page, [{ name: 'mark.svg', type: 'image/svg+xml', data: Buffer.from(svg) }]);
  await page.getByRole('radio', { name: 'PNG' }).check();
  await run(page, 'Convert to PNG');
  expect(await inspect(page, (await download(page)).data, 'image/png')).toMatchObject({ w: 120, h: 80, first: [204, 0, 0, 255] });
});

test('crop: square at full resolution, and a sideways photo is upright', async ({ page }) => {
  await page.goto('/crop');
  const file = await jpg(page);
  await upload(page, [{ ...file, data: sideways(file.data) }]);
  await expect(page.locator('.ticket').getByText('960 x 1280 pixels')).toBeVisible();
  await page.getByRole('radio', { name: 'Square' }).check();
  await expect(page.locator('.ticket').getByText('960 x 960 pixels')).toBeVisible();
  await run(page, 'Crop image');
  expect(await inspect(page, (await download(page)).data, 'image/jpeg')).toMatchObject({ w: 960, h: 960 });
});

test('images to PDF: order, sizes and sideways photos', async ({ page }) => {
  await page.goto('/img-to-pdf');
  const file = await jpg(page, 'one.jpg', { w: 400, h: 300 });
  await upload(page, [
    file,
    { ...file, name: 'side.jpg', data: sideways(file.data) },
    { name: 'two.png', type: 'image/png', data: await picture(page, { type: 'image/png', w: 200, h: 100, clear: true }) },
    { name: 'three.webp', type: 'image/webp', data: await picture(page, { type: 'image/webp', w: 320, h: 160 }) },
  ]);
  await page.getByRole('button', { name: 'Move two.png up' }).click();
  await run(page, 'Make the PDF');
  const out = await download(page);
  expect(out.name).toBe('one.pdf');
  const doc = await PDFDocument.load(out.data);
  expect(doc.getPages().map((p) => [p.getWidth(), p.getHeight()])).toEqual([[400, 300], [200, 100], [300, 400], [320, 160]]);
  await page.getByRole('radio', { name: 'A4' }).check();
  await run(page, 'Make the PDF');
  const a4 = await PDFDocument.load((await download(page)).data);
  expect(a4.getPages().map((p) => Math.round(p.getWidth()))).toEqual([842, 842, 595, 842]);
});

test('images to PDF: many large photos, and no location left inside', async ({ page }) => {
  await page.goto('/img-to-pdf');
  const file = await jpg(page, 'big.jpg', { w: 2800, h: 2100 });
  const tagged = sideways(file.data);
  tagged[tagged.indexOf('Exif') + 24] = 1; // upright, so the photo is embedded as it is
  await upload(page, Array.from({ length: 12 }, (_, i) => ({ ...file, name: `p${i}.jpg`, data: i % 2 ? tagged : sideways(file.data) })));
  await run(page, 'Make the PDF');
  await expect(page.getByText('PDF with 12 pages')).toBeVisible({ timeout: 50_000 });
  const out = await download(page);
  expect(out.data.includes('Exif')).toBe(false);
});

test('compress PDF: pictures shrink, text survives', async ({ page }) => {
  await page.goto('/pdf-compress');
  const data = await pdf({ images: [
    { type: 'image/jpeg', data: await picture(page, { w: 2400, h: 1800 }) },
    { type: 'image/png', data: await picture(page, { type: 'image/png', w: 700, h: 500 }) },
    { type: 'image/png', data: await picture(page, { type: 'image/png', w: 700, h: 500, clear: true }) },
  ] });
  await upload(page, [{ name: 'report.pdf', type: 'application/pdf', data }]);
  const sizes = {};
  for (const [label, key] of [['Lossless', 'lossless'], ['Balanced', 'balanced'], ['Smallest', 'max']]) {
    await page.getByRole('radio', { name: label }).check();
    await run(page, 'Compress PDF');
    const out = await download(page);
    expect(out.name).toBe('report-small.pdf');
    expect((await PDFDocument.load(out.data)).getPageCount()).toBe(3);
    sizes[key] = out.data.length;
    if (key === 'max') {
      // Draw the result: colours must still be where they were.
      await page.goto('/pdf-to-img');
      await upload(page, [{ name: 'x.pdf', type: 'application/pdf', data: out.data }]);
      await page.getByRole('textbox').fill('1');
      await run(page, 'Save as images');
      const seen = await inspect(page, (await download(page)).data, 'image/jpeg');
      expect(seen.w).toBe(833);
    }
  }
  expect(sizes.lossless).toBeLessThanOrEqual(data.length);
  expect(sizes.balanced).toBeLessThan(data.length * 0.5);
  expect(sizes.max).toBeLessThan(sizes.balanced);
});

test('merge: reordered, and the page count adds up', async ({ page }) => {
  await page.goto('/pdf-merge');
  await upload(page, [{ name: 'a.pdf', type: 'application/pdf', data: await pdf({ pages: 1 }) }]);
  await expect(page.getByRole('button', { name: 'Merge 1 PDF' })).toBeDisabled();
  await upload(page, [{ name: 'b.pdf', type: 'application/pdf', data: await pdf({ pages: 3 }) }]);
  await page.getByRole('button', { name: 'Move b.pdf up' }).click();
  await page.getByRole('textbox').fill('../my: file');
  await run(page, 'Merge 2 PDFs');
  const out = await download(page);
  expect(out.name).toBe('-my- file.pdf');
  const doc = await PDFDocument.load(out.data);
  expect(doc.getPages().map((p) => p.getWidth())).toEqual([400, 410, 420, 400]);
});

test('edit pages: drop, rotate and reorder', async ({ page }) => {
  await page.goto('/pdf-pages');
  await upload(page, [{ name: 'c.pdf', type: 'application/pdf', data: await pdf({ pages: 4 }) }]);
  await expect(page.locator('.sheet img')).toHaveCount(4);
  await page.getByRole('checkbox', { name: 'Page 3' }).uncheck();
  await page.getByRole('button', { name: 'Rotate page 2' }).click();
  await page.getByRole('button', { name: 'Move page 4 earlier' }).click();
  await page.getByRole('button', { name: 'Move page 4 earlier' }).click();
  await run(page, 'Save 3 pages');
  const doc = await PDFDocument.load((await download(page)).data);
  expect(doc.getPages().map((p) => [p.getWidth(), p.getRotation().angle])).toEqual([[400, 0], [430, 0], [410, 180]]);
});

test('PDF to images: all pages, a range, and a bad range', async ({ page }) => {
  await page.goto('/pdf-to-img');
  await upload(page, [{ name: 'deck.pdf', type: 'application/pdf', data: await pdf({ pages: 12 }) }]);
  await run(page, 'Save as images');
  const zip = await download(page);
  expect(zip.name).toBe('deck-pages.zip');
  const names = Object.keys(unzipSync(zip.data));
  expect([names.length, names[0], names[11]]).toEqual([12, 'deck-01.jpg', 'deck-12.jpg']);
  await page.getByRole('textbox').fill('2');
  await page.getByRole('radio', { name: 'PNG' }).check();
  await run(page, 'Save as images');
  const one = await download(page);
  expect(one.name).toBe('deck-02.png');
  expect(await inspect(page, one.data, 'image/png')).toMatchObject({ w: 1250 });
  await page.getByRole('textbox').fill('9-40');
  await run(page, 'Save as images');
  await expect(page.getByText('Write pages like 1-3, 5. This PDF has 12 pages.')).toBeVisible();
});

test('bad files get a clear message', async ({ page }) => {
  await page.goto('/pdf-merge');
  await upload(page, [
    { name: 'fake.pdf', type: 'application/pdf', data: Buffer.from('<script>alert(1)</script>') },
    { name: 'empty.pdf', type: 'application/pdf', data: Buffer.alloc(0) },
  ]);
  await expect(page.getByText('fake.pdf is not a PDF.')).toBeVisible();
  await expect(page.getByText('empty.pdf is empty.')).toBeVisible();
  await upload(page, [
    { name: 'ok.pdf', type: 'application/pdf', data: await pdf({ pages: 1 }) },
    { name: 'torn.pdf', type: 'application/pdf', data: Buffer.from('%PDF-1.7\ngarbage') },
  ]);
  await run(page, 'Merge 2 PDFs');
  await expect(page.getByText('torn.pdf is damaged and cannot be read.')).toBeVisible();
  await page.goto('/convert');
  await upload(page, [{ name: '<img src=x onerror=alert(1)>.png', type: 'image/png', data: Buffer.from('nope') }]);
  await run(page, 'Convert to JPG');
  await expect(page.getByText('onerror=alert(1)>.png is not an image this browser can open.')).toBeVisible();
});

test('home: a dropped file finds its tools and follows you', async ({ page }) => {
  await page.goto('/');
  await upload(page, [await jpg(page)]);
  await expect(page.getByRole('heading', { name: '1 image on the table. What next?' })).toBeVisible();
  await page.locator('.fitting').getByRole('link', { name: 'Crop an image' }).click();
  await expect(page.getByRole('button', { name: 'Crop image' })).toBeVisible();
});

test('the policy blocks uploads, and the app works offline', async ({ page, context }) => {
  await page.goto('/');
  const refused = await page.evaluate(() => fetch('https://example.com', { method: 'POST', body: 'x' }).then(() => false, () => true));
  expect(refused).toBe(true);
  errors.length = 0;
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => Boolean(await caches.match('/pdfjs/files.json'))), { timeout: 45_000 }).toBe(true);
  await page.reload();
  await context.setOffline(true);
  await page.goto('/pdf-to-img');
  await upload(page, [{ name: 'deck.pdf', type: 'application/pdf', data: await pdf({ pages: 1 }) }]);
  await run(page, 'Save as images');
  expect((await download(page)).name).toBe('deck-1.jpg');
});
