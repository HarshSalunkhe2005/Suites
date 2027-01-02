import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync, unzlibSync } from 'fflate';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import { download, pdf, picture, upload, watch } from './fixtures';
import { readPdf } from './reader';

watch(test);

const run = (page, name) => page.getByRole('button', { name, exact: true }).click();
const put = async (page, path, data, name = 'doc.pdf') => {
  await page.goto(path);
  await upload(page, [{ name, type: 'application/pdf', data }]);
};
const ready = (page) => expect(page.locator('.stage-page canvas')).toBeVisible();

/** Four pages, one for each rotation, with an off-centre crop box. */
async function turned() {
  const doc = await PDFDocument.create();
  for (const angle of [0, 90, 180, 270]) {
    const page = doc.addPage([500, 700]);
    page.setCropBox(50, 30, 400, 600);
    page.setRotation(degrees(angle));
  }
  return Buffer.from(await doc.save());
}

/** Draw page `number` of a PDF through the app and sample one colour, 0..1 from the top left. */
async function colourAt(page, data, number, spots) {
  await put(page, '/pdf-to-img', data);
  await page.getByRole('textbox').fill(String(number));
  await page.getByRole('radio', { name: 'PNG' }).check();
  await run(page, 'Save as images');
  const png = (await download(page)).data;
  return page.evaluate(async ({ bytes, spots }) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    return spots.map(([x, y]) => [...ctx.getImageData(Math.floor(x * (bitmap.width - 1)), Math.floor(y * (bitmap.height - 1)), 1, 1).data.slice(0, 3)]);
  }, { bytes: [...png], spots });
}

test('split: single pages, equal parts, and chosen ranges', async ({ page }) => {
  await put(page, '/pdf-split', await pdf({ pages: 5 }));
  await run(page, 'Make 5 files');
  let out = await download(page);
  expect(Object.keys(unzipSync(out.data))).toEqual(['doc-1.pdf', 'doc-2.pdf', 'doc-3.pdf', 'doc-4.pdf', 'doc-5.pdf']);
  await page.getByRole('radio', { name: 'Every few pages' }).check();
  await run(page, 'Make 3 files');
  out = unzipSync((await download(page)).data);
  expect(Object.keys(out)).toEqual(['doc-1-2.pdf', 'doc-3-4.pdf', 'doc-5.pdf']);
  expect((await readPdf(out['doc-3-4.pdf'])).map((p) => p.text)).toEqual(['Page 3', 'Page 4']);
  await page.getByRole('radio', { name: 'Pages I choose' }).check();
  await page.getByRole('textbox').fill('2-9');
  await expect(page.getByText('This PDF has 5 pages.')).toBeVisible();
  await page.getByRole('textbox').fill('4, 1-2');
  await run(page, 'Make 2 files');
  out = unzipSync((await download(page)).data);
  expect((await readPdf(out['doc-1-2.pdf'])).length).toBe(2);
  expect((await readPdf(out['doc-4.pdf']))[0].text).toBe('Page 4');
});

test('page numbers land where asked on every page rotation', async ({ page }) => {
  await put(page, '/pdf-numbers', await turned());
  await ready(page);
  await page.getByRole('radio', { name: 'Top right' }).check();
  await page.getByRole('radio', { name: '1 of 9' }).check();
  await page.getByRole('spinbutton').fill('7');
  await run(page, 'Add numbers');
  const pages = await readPdf((await download(page)).data);
  expect(pages.map((p) => p.text)).toEqual(['7 of 10', '8 of 10', '9 of 10', '10 of 10']);
  expect(pages.map((p) => [p.w, p.h])).toEqual([[400, 600], [600, 400], [400, 600], [600, 400]]);
  for (const p of pages) {
    expect(p.words[0].x).toBeGreaterThan(p.w - 90);
    expect(p.words[0].y).toBeLessThan(50);
  }
  await page.getByRole('checkbox', { name: /Leave the first page/ }).check();
  await page.getByRole('radio', { name: 'Page 1' }).check();
  await run(page, 'Add numbers');
  expect((await readPdf((await download(page)).data)).map((p) => p.text)).toEqual(['', 'Page 7', 'Page 8', 'Page 9']);
});

test('watermark: words, Hindi words, and a picture', async ({ page }) => {
  await put(page, '/pdf-watermark', await turned());
  await ready(page);
  await run(page, 'Add watermark');
  let pages = await readPdf((await download(page)).data);
  expect(pages.every((p) => p.text === 'DRAFT')).toBe(true);
  await page.getByRole('radio', { name: 'Repeated' }).check();
  await run(page, 'Add watermark');
  pages = await readPdf((await download(page)).data);
  expect(pages[0].words.length).toBeGreaterThan(6);
  // Not in the built-in PDF fonts, so it is drawn. It must be there, in the middle.
  await page.getByRole('radio', { name: 'Once' }).check();
  await page.getByRole('radio', { name: 'Straight' }).check();
  await page.getByRole('radio', { name: 'Red' }).check();
  await page.getByRole('radio', { name: 'Strong' }).check();
  await page.getByRole('textbox').fill('गोपनीय');
  await run(page, 'Add watermark');
  const hindi = (await download(page)).data;
  const row = Array.from({ length: 300 }, (_, i) => [0.1 + (i / 300) * 0.8, 0.5]);
  const reds = (await colourAt(page, hindi, 2, row)).filter(([r, g]) => r - g > 40);
  expect(reds.length).toBeGreaterThan(5);

  await put(page, '/pdf-watermark', await turned());
  await page.getByRole('radio', { name: 'A picture' }).check();
  await expect(page.getByText('Choose a picture first.')).toBeVisible();
  await page.locator('.ticket input[type=file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: await picture(page, { type: 'image/png', w: 200, h: 100, clear: true }) });
  await run(page, 'Add watermark');
  const marked = await PDFDocument.load((await download(page)).data);
  expect(marked.getPageCount()).toBe(4);
});

test('crop: the same part of every page, whichever way it is turned', async ({ page }) => {
  await put(page, '/pdf-crop', await turned());
  await ready(page);
  await run(page, 'Crop 4 pages');
  const pages = await readPdf((await download(page)).data);
  expect(pages.map((p) => [Math.round(p.w), Math.round(p.h)])).toEqual([[336, 504], [504, 336], [336, 504], [504, 336]]);
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.getByRole('radio', { name: 'Only this page' }).check();
  await run(page, 'Crop 1 page');
  const one = await readPdf((await download(page)).data);
  expect(one.map((p) => Math.round(p.w))).toEqual([400, 504, 400, 600]);
});

test('edit: text, highlight, drawing and undo, placed as shown', async ({ page }) => {
  await put(page, '/pdf-edit', await turned());
  await ready(page);
  await page.getByRole('button', { name: 'Next page' }).click(); // the 90 degree page, 600 x 400
  await expect(page.getByText('Page 2 of 4')).toBeVisible();
  await run(page, 'Text');
  await page.getByRole('textbox').fill('Hello ₹');
  await page.getByRole('textbox').fill('Hello there\nsecond line');
  const mark = page.getByRole('button', { name: /^Text: Hello/ });
  const stage = await page.locator('.stage-page').boundingBox();
  const box = await mark.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - stage.width / 4, box.y + box.height / 2 - stage.height / 4, { steps: 5 });
  await page.mouse.up();
  const moved = await mark.boundingBox();
  const seen = { x: (moved.x - stage.x) / stage.width, y: (moved.y - stage.y) / stage.height };
  await run(page, 'Highlight');
  await run(page, 'Box');
  await run(page, 'Undo');
  await expect(page.getByRole('button', { name: /^Box\. Arrow/ })).toHaveCount(0);
  await run(page, 'Draw');
  await page.mouse.move(stage.x + stage.width * 0.7, stage.y + stage.height * 0.8);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width * 0.9, stage.y + stage.height * 0.8, { steps: 8 });
  await page.mouse.up();
  await run(page, 'Save PDF');
  const { data, name } = await download(page);
  expect(name).toBe('doc-edited.pdf');
  const pages = await readPdf(data);
  expect(pages.map((p) => p.words.length)).toEqual([0, 2, 0, 0]);
  const [first, second] = pages[1].words;
  expect([first.text, second.text]).toEqual(['Hello there', 'second line']);
  expect(Math.abs(first.x / 600 - seen.x)).toBeLessThan(0.015);
  expect(first.y / 400 - seen.y).toBeGreaterThan(0);
  expect(first.y / 400 - seen.y).toBeLessThan(0.07);
  expect(second.y).toBeGreaterThan(first.y);
  const [highlight, line, empty] = await colourAt(page, data, 2, [[0.5, 0.5], [0.8, 0.8], [0.95, 0.1]]);
  expect(highlight[2]).toBeLessThan(120);
  expect(Math.max(...line)).toBeLessThan(90);
  expect(empty).toEqual([255, 255, 255]);
});

test('edit: works with the keyboard alone', async ({ page }) => {
  await put(page, '/pdf-edit', await pdf({ pages: 2 }));
  await ready(page);
  await page.getByRole('button', { name: 'Tick', exact: true }).press('Enter');
  const mark = page.getByRole('button', { name: /^Tick\. Arrow/ });
  const before = await mark.boundingBox();
  await mark.focus();
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Alt+Shift+ArrowDown');
  const after = await mark.boundingBox();
  expect(after.x).toBeGreaterThan(before.x + 5);
  expect(after.height).toBeGreaterThan(before.height + 5);
  await page.keyboard.press('Delete');
  await expect(mark).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save PDF' })).toBeDisabled();
});

test('sign: drawn, typed and photographed signatures, on every page', async ({ page }) => {
  await put(page, '/pdf-sign', await pdf({ pages: 3 }), 'lease.pdf');
  await ready(page);
  const pad = await page.locator('.sign-pad').boundingBox();
  await page.mouse.move(pad.x + 40, pad.y + 80);
  await page.mouse.down();
  for (let i = 1; i < 12; i++) await page.mouse.move(pad.x + 40 + i * 15, pad.y + 80 + (i % 2 ? -40 : 30));
  await page.mouse.up();
  await run(page, 'Place it');
  await expect(page.getByRole('button', { name: /^Signature\. Arrow/ })).toHaveCount(1);
  await page.getByRole('checkbox', { name: 'Put this on every page' }).check();
  await page.getByRole('radio', { name: 'Type' }).check();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Asha Rao');
  await run(page, 'Place it');
  await expect(page.getByRole('button', { name: /^Signature\. Arrow/ })).toHaveCount(2);
  await page.getByRole('radio', { name: 'Photo' }).check();
  const photo = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(600, 300);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#e9e4d8';
    ctx.fillRect(0, 0, 600, 300);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(150, 200);
    ctx.bezierCurveTo(200, 20, 300, 280, 450, 100);
    ctx.stroke();
    return [...new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg' })).arrayBuffer())];
  });
  await page.locator('.sign input[type=file]').setInputFiles({ name: 'ink.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(photo) });
  await expect(page.getByRole('button', { name: /^Signature\. Arrow/ })).toHaveCount(3);
  const shape = await page.getByRole('button', { name: /^Signature\. Arrow/ }).last().boundingBox();
  expect(shape.width / shape.height).toBeLessThan(5); // trimmed to the ink, paper gone
  if (process.env.SHOTS) await page.screenshot({ path: 'design/signing.png', fullPage: true });
  await run(page, 'Save signed PDF');
  const { data, name } = await download(page);
  expect(name).toBe('lease-signed.pdf');
  const doc = await PDFDocument.load(data);
  const images = doc.getPages().map((p) => p.node.Resources().lookup(p.node.context.obj('XObject'))?.keys().length ?? 0);
  expect(images).toEqual([3, 1, 1]);
});

test('redact: the words are gone from the file, other pages keep theirs', async ({ page }) => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const line of ['Account 998877', 'Public notes']) doc.addPage([400, 600]).drawText(line, { x: 40, y: 540, size: 28, font });
  await put(page, '/pdf-redact', Buffer.from(await doc.save({ useObjectStreams: false })));
  await ready(page);
  const stage = await page.locator('.stage-page').boundingBox();
  await page.mouse.move(stage.x + stage.width * 0.05, stage.y + stage.height * 0.03);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width * 0.9, stage.y + stage.height * 0.13, { steps: 4 });
  await page.mouse.up();
  await run(page, 'Redact PDF');
  const { data } = await download(page);
  const pages = await readPdf(data);
  expect(pages.map((p) => p.text)).toEqual(['', 'Public notes']);
  expect([pages[0].w, pages[0].h]).toEqual([400, 600]);
  // Look inside every object too, not only at what a reader shows.
  const inside = await PDFDocument.load(data);
  const everything = inside.context.enumerateIndirectObjects().map(([, o]) => {
    try {
      return Buffer.from(o.getContents ? (o.dict.toString().includes('FlateDecode') ? unzlibSync(o.getContents()) : o.getContents()) : o.toString()).toString('latin1');
    } catch {
      return '';
    }
  }).join('\n');
  expect(everything).not.toMatch(/998877|3939383837370?/);
  const [hidden] = await colourAt(page, data, 1, [[0.3, 0.08]]);
  expect(Math.max(...hidden)).toBeLessThan(12);
});

test('protect, then unlock: wrong and right passwords', async ({ page }) => {
  const data = await pdf({ pages: 2 });
  await put(page, '/pdf-protect', data);
  await page.getByLabel('Password', { exact: true }).fill('-चाबी key é');
  await expect(page.getByText('Type the same password twice.')).toBeVisible();
  await page.getByLabel('Password again', { exact: true }).fill('-चाबी key é');
  await run(page, 'Lock PDF');
  const locked = (await download(page)).data;
  await expect(readPdf(locked)).rejects.toThrow(/password/i);
  await expect(readPdf(locked, 'nope')).rejects.toThrow(/password/i);
  expect((await readPdf(locked, '-चाबी key é'))[0].text).toBe('Page 1');
  expect(locked.includes('/AESV3')).toBe(true);

  await put(page, '/pdf-merge', locked, 'locked.pdf');
  await upload(page, [{ name: 'b.pdf', type: 'application/pdf', data }]);
  await run(page, 'Merge 2 PDFs');
  await expect(page.getByText('locked.pdf is password protected. Use Unlock a PDF first.')).toBeVisible();

  await put(page, '/pdf-unlock', locked);
  await page.getByLabel('Its password', { exact: true }).fill('wrong');
  await run(page, 'Unlock PDF');
  await expect(page.getByText('That password does not open this PDF.')).toBeVisible();
  await page.getByLabel('Its password', { exact: true }).fill('-चाबी key é');
  await run(page, 'Unlock PDF');
  expect((await readPdf((await download(page)).data)).length).toBe(2);
  await put(page, '/pdf-unlock', data);
  await run(page, 'Unlock PDF');
  await expect(page.getByText('This PDF has no password.')).toBeVisible();
});

test('repair: a broken index is rebuilt, rubbish is refused', async ({ page }) => {
  const doc = await PDFDocument.load(await pdf({ pages: 3 }));
  const whole = Buffer.from(await doc.save({ useObjectStreams: false }));
  await put(page, '/pdf-repair', whole.subarray(0, whole.lastIndexOf('xref\n', whole.lastIndexOf('startxref') - 1)));
  await run(page, 'Repair PDF');
  await expect(page.getByRole('heading', { name: 'PDF repaired' })).toBeVisible();
  expect((await readPdf((await download(page)).data)).map((p) => p.text)).toEqual(['Page 1', 'Page 2', 'Page 3']);
  await put(page, '/pdf-repair', Buffer.from('%PDF-1.7\nnothing here'));
  await run(page, 'Repair PDF');
  await expect(page.getByText('This PDF is too damaged to read.')).toBeVisible();
});

test('form: every kind of box is filled, and can be locked', async ({ page }) => {
  const doc = await PDFDocument.create();
  const sheet = doc.addPage([500, 600]);
  const form = doc.getForm();
  form.createTextField('full.name').addToPage(sheet, { x: 50, y: 500, width: 200, height: 24 });
  form.createCheckBox('agree').addToPage(sheet, { x: 50, y: 450, width: 18, height: 18 });
  const plan = form.createRadioGroup('plan');
  plan.addOptionToPage('Basic', sheet, { x: 50, y: 400, width: 18, height: 18 });
  plan.addOptionToPage('Plus', sheet, { x: 100, y: 400, width: 18, height: 18 });
  const city = form.createDropdown('city');
  city.addOptions(['Pune', 'Mumbai']);
  city.addToPage(sheet, { x: 50, y: 350, width: 120, height: 24 });
  await put(page, '/pdf-form', Buffer.from(await doc.save()));
  await page.getByLabel('full.name').fill('Asha Rao');
  await page.getByLabel('agree').check();
  await page.locator('.form-boxes input[type=radio]').nth(1).check();
  await page.getByLabel('city').selectOption('Mumbai');
  await run(page, 'Save filled form');
  const filled = (await PDFDocument.load((await download(page)).data)).getForm();
  expect([
    filled.getTextField('full.name').getText(), filled.getCheckBox('agree').isChecked(),
    filled.getRadioGroup('plan').getSelected(), filled.getDropdown('city').getSelected(),
  ]).toEqual(['Asha Rao', true, 'Plus', ['Mumbai']]);
  await page.getByRole('checkbox', { name: /Lock the answers/ }).check();
  await run(page, 'Save filled form');
  const locked = (await download(page)).data;
  expect((await PDFDocument.load(locked)).getForm().getFields().length).toBe(0);
  expect((await readPdf(locked))[0].text).toContain('Asha Rao');
  await page.getByLabel('full.name').fill('आशा');
  await run(page, 'Save filled form');
  await expect(page.getByText(/Form boxes only take English/)).toBeVisible();
  await put(page, '/pdf-form', await pdf({ pages: 1 }));
  await expect(page.getByText('This PDF has no form boxes.')).toBeVisible();
});

async function report(change = false) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const sheet = doc.addPage([595, 842]);
  const write = (text, x, y, size = 11, f = font) => sheet.drawText(text, { x, y, size, font: f });
  write('Annual Report', 50, 780, 26);
  write('Our results', 50, 740, 12, bold);
  write('Sales rose in every region this year, and the', 50, 715);
  write(`team grew to ${change ? 'sixty' : 'forty'} people by Decem-`, 50, 701);
  write('ber.', 50, 687);
  write('• First point <b>&amp;', 60, 660);
  write('• Second point', 60, 645);
  for (const [i, row] of [['City', 'Units'], ['Pune', '120'], ['Nashik', '85']].entries()) {
    write(row[0], 50, 600 - i * 16);
    write(row[1], 250, 600 - i * 16);
  }
  return Buffer.from(await doc.save());
}

test('PDF to Word, Markdown and text keep the structure', async ({ page }) => {
  await put(page, '/pdf-to-word', await report());
  await page.getByRole('radio', { name: 'Markdown' }).check();
  await run(page, 'Save as Markdown');
  expect((await download(page)).data.toString()).toBe([
    '# Annual Report', '', '### Our results', '',
    'Sales rose in every region this year, and the team grew to forty people by December.', '',
    '- First point \\<b\\>&amp;', '- Second point', '',
    '| City | Units |', '| --- | --- |', '| Pune | 120 |', '| Nashik | 85 |', '',
  ].join('\n'));
  await page.getByRole('radio', { name: 'Word' }).check();
  await run(page, 'Save as Word');
  const { data, name } = await download(page);
  expect(name).toBe('doc.docx');
  const body = strFromU8(unzipSync(data)['word/document.xml']);
  expect(body).toContain('First point &lt;b&gt;&amp;amp;');
  expect(body.match(/<w:tr>/g).length).toBe(3);
  const broken = await page.evaluate((text) => new DOMParser().parseFromString(text, 'text/xml').querySelector('parsererror')?.textContent ?? '', body);
  expect(broken).toBe('');
});

test('compare: finds the one changed word', async ({ page }) => {
  await page.goto('/pdf-compare');
  await upload(page, [{ name: 'old.pdf', type: 'application/pdf', data: await report() }, { name: 'new.pdf', type: 'application/pdf', data: await report(true) }]);
  await run(page, 'Compare');
  await expect(page.getByRole('heading', { name: '1 word added, 1 removed' })).toBeVisible();
  await expect(page.locator('.changes-text ins')).toHaveText('sixty');
  await expect(page.locator('.changes-text del')).toHaveText('forty');
});

test('locking and reading scans work offline once used', async ({ page, context }) => {
  const blank = await PDFDocument.create();
  blank.addPage([400, 600]);
  const scan = Buffer.from(await blank.save());
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => Boolean(await caches.match('/pdfjs/files.json'))), { timeout: 45_000 }).toBe(true);
  await page.reload();
  for (const offline of [false, true]) {
    await context.setOffline(offline);
    await put(page, '/pdf-ocr', scan);
    await run(page, 'Read the text');
    // A blank page: the reader ran, and found nothing.
    await expect(page.getByText('No words were found on these pages.')).toBeVisible({ timeout: 30_000 });
  }
  await put(page, '/pdf-protect', scan);
  await page.getByLabel('Password', { exact: true }).fill('a');
  await page.getByLabel('Password again').fill('a');
  await run(page, 'Lock PDF');
  expect((await download(page)).name).toBe('doc-locked.pdf');
});

for (const [language, name, lines, find] of [
  ['English', 'english', ['Invoice number 4821', 'Total due on Friday'], /Invoice number 4821[\s\S]*Total due on Friday/],
  ['Hindi', 'hindi', ['भारत एक विशाल देश है'], /भारत/],
  ['Marathi', 'marathi', ['महाराष्ट्र राज्य शासन'], /महाराष्ट्र/],
]) {
  test(`read a scan: ${name}`, async ({ page }) => {
    await page.goto('/pdf-ocr');
    const scan = await page.evaluate(async (text) => {
      const canvas = new OffscreenCanvas(1240, 1754);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 1240, 1754);
      ctx.fillStyle = '#222';
      ctx.font = '56px "Times New Roman", "Nirmala UI", serif';
      text.forEach((line, i) => ctx.fillText(line, 150, 300 + i * 110));
      return [...new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer())];
    }, lines);
    const doc = await PDFDocument.create();
    const image = await doc.embedJpg(new Uint8Array(scan));
    // Stored sideways and turned back by the page, as many scanners do.
    const sheet = doc.addPage([842, 595]);
    sheet.setRotation(degrees(90));
    sheet.drawImage(image, { x: 842, y: 0, width: 595, height: 842, rotate: degrees(90) });
    await upload(page, [{ name: 'scan.pdf', type: 'application/pdf', data: Buffer.from(await doc.save()) }]);
    await page.getByRole('radio', { name: language, exact: language === 'English' }).check();
    await run(page, 'Read the text');
    await expect(page.getByRole('heading', { name: '1 page now searchable' })).toBeVisible({ timeout: 50_000 });
    const [read] = await readPdf((await download(page)).data);
    expect(read.words.map((w) => w.text).join(' ').normalize('NFC')).toMatch(find);
    const first = read.words[0];
    expect(Math.abs(first.x - (150 / 1240) * 595)).toBeLessThan(12);
    expect(Math.abs(first.y - (300 / 1754) * 842)).toBeLessThan(12);
  });
}

test('a result goes straight on to the next tool', async ({ page }) => {
  await put(page, '/pdf-split', await pdf({ pages: 3 }));
  await page.getByRole('radio', { name: 'Pages I choose' }).check();
  await page.getByRole('textbox').fill('1-2');
  await run(page, 'Make 1 file');
  await run(page, 'Use it in another tool');
  await expect(page.getByRole('heading', { name: '1 PDF on the table. What next?' })).toBeVisible();
  await page.locator('.fitting').getByRole('link', { name: 'Add page numbers' }).click();
  await ready(page);
  await run(page, 'Add numbers');
  const out = await download(page);
  expect(out.name).toBe('doc-1-2-numbered.pdf');
  expect((await readPdf(out.data)).length).toBe(2);
});

test('compress several PDFs at once', async ({ page }) => {
  await page.goto('/pdf-compress');
  const photo = { type: 'image/jpeg', data: await picture(page) };
  const data = await pdf({ pages: 1, images: [photo] });
  await upload(page, ['a.pdf', 'b.pdf'].map((name) => ({ name, type: 'application/pdf', data })));
  await run(page, 'Compress 2 PDFs');
  const files = unzipSync((await download(page)).data);
  expect(Object.keys(files)).toEqual(['a-small.pdf', 'b-small.pdf']);
  expect(files['a-small.pdf'].length).toBeLessThan(data.length * 0.6);
});
