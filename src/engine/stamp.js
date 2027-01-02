import {
  BlendMode, LineCapStyle, PDFDocument, PDFName, StandardFonts, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb,
} from 'pdf-lib';
import { load } from './pdf';
import { BASELINE, FONT, LINE } from './textbox';

const colour = (hex) => rgb(...[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255));

/** Size of the page as seen, and the matrix from that view to PDF space. */
export function pageView(page) {
  const { x, y, width, height } = page.getCropBox();
  const unit = page.node.lookup(PDFName.of('UserUnit'))?.asNumber?.() || 1;
  const turn = ((page.getRotation().angle % 360) + 360) % 360;
  const matrix = {
    0: [1, 0, 0, 1, x, y],
    90: [0, 1, -1, 0, x + width, y],
    180: [-1, 0, 0, -1, x + width, y + height],
    270: [0, -1, 1, 0, x, y + height],
  }[turn];
  const [w, h] = turn % 180 ? [height, width] : [width, height];
  return { w: w * unit, h: h * unit, matrix: matrix.map((n, i) => (i < 4 ? n / unit : n)) };
}

/** Scripts outside Western Europe are drawn by the browser, so they shape correctly. */
async function textPicture({ text, size, bold, color, w, h }) {
  const scale = Math.min(6, 4000 / Math.max(w, h));
  const canvas = new OffscreenCanvas(Math.ceil(w * scale), Math.ceil(h * scale));
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.fillStyle = color;
  text.split('\n').forEach((line, i) => ctx.fillText(line, 0, size * (BASELINE + i * LINE)));
  return new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
}

/** pictures: { key: PNG or JPEG bytes }. */
export async function stampPdf(bytes, marks, pictures = {}, onProgress = () => {}) {
  const doc = await load(bytes);
  const made = new Map();
  const once = (key, make) => {
    if (!made.has(key)) made.set(key, make());
    return made.get(key);
  };
  const embed = (data) => (data[0] === 0xff ? doc.embedJpg(data) : doc.embedPng(data));
  const pages = doc.getPages();
  const byPage = Map.groupBy(marks, (mark) => mark.page);
  let done = 0;

  for (const [index, list] of byPage) {
    const page = pages[index];
    const view = pageView(page);
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...view.matrix));
    for (const mark of list) {
      const { w, h, opacity = 1 } = mark;
      const turn = (-(mark.angle ?? 0) * Math.PI) / 180;
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(
        Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), mark.x + w / 2, view.h - mark.y - h / 2,
      ));
      const [left, top] = [-w / 2, h / 2];
      if (mark.type === 'text') {
        const font = await once(`font${mark.bold}`, () => doc.embedFont(mark.bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica));
        const lines = mark.text.split('\n');
        let plain = true;
        try {
          lines.forEach((line) => font.encodeText(line));
        } catch {
          plain = false;
        }
        if (plain) {
          lines.forEach((line, i) => page.drawText(line, {
            x: left, y: top - mark.size * (BASELINE + i * LINE), size: mark.size, font, color: colour(mark.color), opacity,
          }));
        } else {
          const key = JSON.stringify([mark.text, mark.size, mark.bold, mark.color]);
          const picture = await once(key, async () => doc.embedPng(await textPicture(mark)));
          page.drawImage(picture, { x: left, y: -h / 2, width: w, height: h, opacity });
        }
      } else if (mark.type === 'image') {
        const picture = await once(mark.picture, () => embed(pictures[mark.picture]));
        page.drawImage(picture, { x: left, y: -h / 2, width: w, height: h, opacity });
      } else if (mark.type === 'path') {
        for (const stroke of mark.strokes) {
          const at = stroke.map(([px, py]) => ({ x: left + px * w, y: top - py * h }));
          if (at.length === 1) at.push(at[0]);
          for (let i = 1; i < at.length; i++) {
            page.drawLine({ start: at[i - 1], end: at[i], thickness: mark.stroke, color: colour(mark.color), lineCap: LineCapStyle.Round });
          }
        }
      } else {
        page.drawRectangle({
          x: left, y: -h / 2, width: w, height: h, opacity, borderOpacity: opacity,
          ...(mark.fill && { color: colour(mark.fill) }),
          ...(mark.stroke && { borderColor: colour(mark.color), borderWidth: mark.stroke }),
          ...(mark.blend && { blendMode: BlendMode.Multiply }),
        });
      }
      page.pushOperators(popGraphicsState());
    }
    page.pushOperators(popGraphicsState());
    onProgress(++done / byPage.size);
  }
  return { bytes: await doc.save(), pages: pages.length };
}

/** Replace whole pages with pictures, leaving nothing of the original behind. */
export async function replacePages(bytes, pictures) {
  const source = await load(bytes);
  const out = await PDFDocument.create();
  const flat = new Map(pictures.map((picture) => [picture.page, picture]));
  const keep = source.getPageIndices().filter((i) => !flat.has(i));
  const copies = await out.copyPages(source, keep);
  for (const index of source.getPageIndices()) {
    const picture = flat.get(index);
    if (!picture) {
      out.addPage(copies[keep.indexOf(index)]);
      continue;
    }
    const image = await out.embedJpg(picture.bytes);
    out.addPage([picture.w, picture.h]).drawImage(image, { x: 0, y: 0, width: picture.w, height: picture.h });
  }
  return { bytes: await out.save(), pages: out.getPageCount() };
}

/** layers: [{ page, bytes }], each a one-page PDF of invisible text from OCR. */
export async function addTextLayers(bytes, layers) {
  const doc = await load(bytes);
  const pages = doc.getPages();
  for (const layer of layers) {
    const [text] = await doc.embedPdf(layer.bytes, [0]);
    const page = pages[layer.page];
    const view = pageView(page);
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...view.matrix));
    page.drawPage(text, { x: 0, y: 0, width: view.w, height: view.h });
    page.pushOperators(popGraphicsState());
  }
  return { bytes: await doc.save() };
}

/** box: fractions of the page as seen, from the top left. pages: indices. */
export async function cropPdf(bytes, box, pages) {
  const doc = await load(bytes);
  for (const index of pages) {
    const page = doc.getPage(index);
    const { w, h, matrix: [a, b, c, d, e, f] } = pageView(page);
    const corner = (u, v) => [a * u + c * v + e, b * u + d * v + f];
    const [x1, y1] = corner(box.x * w, (1 - box.y - box.h) * h);
    const [x2, y2] = corner((box.x + box.w) * w, (1 - box.y) * h);
    const area = [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)];
    page.setCropBox(...area);
    for (const set of ['setTrimBox', 'setBleedBox', 'setArtBox']) page[set](...area);
  }
  return { bytes: await doc.save() };
}
