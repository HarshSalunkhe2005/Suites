import { unzlibSync } from 'fflate';
import {
  PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, degrees,
} from 'pdf-lib';
import {
  isJpeg, jpegChannels, looksLikePdf, stripJpegMetadata, undoPngPredictor,
} from './bytes';
import { ToolError } from './errors';
import { encode } from './image';

const N = (name) => PDFName.of(name);
const LEVELS = {
  lossless: null,
  balanced: { quality: 0.72, maxEdge: 2000 },
  max: { quality: 0.45, maxEdge: 1200 },
};
const MAX_PIXELS = 100_000_000;
const A4 = [595.28, 841.89];

export async function load(bytes, name = 'This file') {
  if (!looksLikePdf(bytes)) throw new ToolError(`${name} is not a PDF.`);
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    // The parser forgives a missing page tree until somebody asks for a page.
    if (doc.getPageCount() === 0) throw new Error('no pages');
    return doc;
  } catch (error) {
    if (/encrypted/i.test(String(error?.message))) {
      throw new ToolError(`${name} is password protected. Use Unlock a PDF first.`);
    }
    throw new ToolError(`${name} is damaged and cannot be read.`);
  }
}

/** Delete objects nothing points at. Edited PDFs often carry old copies. */
function dropUnused(context) {
  const seen = new Set();
  const stack = [context.trailerInfo.Root, context.trailerInfo.Info];
  while (stack.length) {
    const item = stack.pop();
    if (item instanceof PDFRef) {
      if (seen.has(item)) continue;
      seen.add(item);
      stack.push(context.lookup(item));
    } else if (item instanceof PDFDict) stack.push(...item.values());
    else if (item instanceof PDFArray) stack.push(...item.asArray());
    else if (item instanceof PDFStream) stack.push(...item.dict.values());
  }
  for (const [ref] of context.enumerateIndirectObjects()) if (!seen.has(ref)) context.delete(ref);
}

/** Channels for colour spaces that survive becoming a plain RGB JPEG. */
function channelsOf(context, dict) {
  const space = context.lookup(dict.get(N('ColorSpace')));
  if (space === N('DeviceRGB')) return 3;
  if (space === N('DeviceGray')) return 1;
  if (space instanceof PDFArray && context.lookup(space.get(0)) === N('ICCBased')) {
    const count = context.lookup(space.get(1))?.dict?.get(N('N'));
    const channels = count instanceof PDFNumber ? count.asNumber() : 0;
    return channels === 1 || channels === 3 ? channels : 0;
  }
  return 0;
}

const numberAt = (context, dict, key) => {
  const value = context.lookup(dict.get(N(key)));
  return value instanceof PDFNumber ? value.asNumber() : 0;
};

function rawPixels(context, dict, contents, width, height, channels) {
  if (numberAt(context, dict, 'BitsPerComponent') !== 8) return null;
  const rowBytes = width * channels;
  const parms = context.lookup(dict.get(N('DecodeParms')));
  const predictor = parms instanceof PDFDict ? numberAt(context, parms, 'Predictor') || 1 : 1;
  if (predictor > 1 && predictor < 10) return null;
  // A fixed output size means a hostile stream cannot expand without limit.
  let data = unzlibSync(contents, { out: new Uint8Array(height * (rowBytes + (predictor > 1 ? 1 : 0))) });
  if (predictor >= 10) {
    if (numberAt(context, parms, 'Columns') !== width) return null;
    if ((numberAt(context, parms, 'Colors') || 1) !== channels) return null;
    data = undoPngPredictor(data, rowBytes, height, channels);
  }
  if (!data || data.length < rowBytes * height) return null;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const at = i * channels;
    rgba[i * 4] = data[at];
    rgba[i * 4 + 1] = data[at + (channels === 3 ? 1 : 0)];
    rgba[i * 4 + 2] = data[at + (channels === 3 ? 2 : 0)];
    rgba[i * 4 + 3] = 255;
  }
  return createImageBitmap(new ImageData(rgba, width, height));
}

async function shrinkImage(context, stream, { quality, maxEdge }) {
  const { dict, contents } = stream;
  const width = numberAt(context, dict, 'Width');
  const height = numberAt(context, dict, 'Height');
  if (contents.length < 8192 || !width || !height || width * height > MAX_PIXELS) return null;
  if (dict.has(N('Decode')) || dict.has(N('ImageMask'))) return null;
  // A colour-key mask needs exact pixel values, which JPEG does not keep.
  if (context.lookup(dict.get(N('Mask'))) instanceof PDFArray) return null;
  const channels = channelsOf(context, dict);
  if (!channels) return null;

  let filter = context.lookup(dict.get(N('Filter')));
  if (filter instanceof PDFArray && filter.size() === 1) filter = context.lookup(filter.get(0));

  let bitmap = null;
  if (filter === N('DCTDecode')) {
    const components = jpegChannels(contents);
    if (components !== 1 && components !== 3) return null;
    bitmap = await createImageBitmap(new Blob([stripJpegMetadata(contents)], { type: 'image/jpeg' }));
  } else if (filter === N('FlateDecode')) {
    bitmap = await rawPixels(context, dict, contents, width, height, channels);
  }
  if (!bitmap) return null;

  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const newWidth = Math.max(1, Math.round(bitmap.width * scale));
  const newHeight = Math.max(1, Math.round(bitmap.height * scale));
  const blob = await encode(bitmap, { type: 'image/jpeg', quality, scale });
  bitmap.close();
  if (blob.size >= contents.length * 0.95) return null;

  const next = dict.clone(context);
  for (const key of ['DecodeParms', 'Length']) next.delete(N(key));
  next.set(N('Filter'), N('DCTDecode'));
  next.set(N('ColorSpace'), N('DeviceRGB'));
  next.set(N('BitsPerComponent'), PDFNumber.of(8));
  next.set(N('Width'), PDFNumber.of(newWidth));
  next.set(N('Height'), PDFNumber.of(newHeight));
  return PDFRawStream.of(next, new Uint8Array(await blob.arrayBuffer()));
}

/** Recompress pictures only. Text stays text: sharp, selectable, searchable. */
export async function compressPdf(bytes, level, onProgress = () => {}, name = undefined) {
  const doc = await load(bytes, name);
  const { context } = doc;
  dropUnused(context);
  const settings = LEVELS[level];
  let shrunk = 0;
  if (settings) {
    const images = [];
    const masks = new Set();
    for (const [ref, object] of context.enumerateIndirectObjects()) {
      if (!(object instanceof PDFRawStream) || object.dict.get(N('Subtype')) !== N('Image')) continue;
      images.push([ref, object]);
      for (const key of ['SMask', 'Mask']) {
        const mask = object.dict.get(N(key));
        if (mask instanceof PDFRef) masks.add(mask);
      }
    }
    for (const [i, [ref, object]] of images.entries()) {
      onProgress(i / images.length);
      if (masks.has(ref)) continue;
      try {
        const smaller = await shrinkImage(context, object, settings);
        if (smaller) {
          context.assign(ref, smaller);
          shrunk++;
        }
      } catch {
        // One odd picture must not sink the document: it stays as it was.
      }
    }
  }
  const output = await doc.save({ useObjectStreams: true });
  // Never hand back something bigger than what came in.
  return output.length < bytes.length ? { bytes: output, shrunk } : { bytes, shrunk: 0 };
}

export async function mergePdfs(files, onProgress = () => {}) {
  const merged = await PDFDocument.create();
  for (const [i, { name, bytes }] of files.entries()) {
    onProgress(i / files.length);
    const source = await load(bytes, name);
    for (const page of await merged.copyPages(source, source.getPageIndices())) merged.addPage(page);
  }
  return { bytes: await merged.save(), pages: merged.getPageCount() };
}

/** pages: [{ index, rotate }] in the order they should appear. */
export async function rebuildPdf(bytes, pages) {
  const source = await load(bytes);
  const out = await PDFDocument.create();
  const copies = await out.copyPages(source, pages.map((page) => page.index));
  copies.forEach((page, i) => {
    page.setRotation(degrees((page.getRotation().angle + pages[i].rotate + 360) % 360));
    out.addPage(page);
  });
  return { bytes: await out.save(), pages: out.getPageCount() };
}

/** groups: lists of page indices. Each list becomes its own PDF. */
export async function splitPdf(bytes, groups, onProgress = () => {}) {
  const source = await load(bytes);
  const files = [];
  for (const [i, group] of groups.entries()) {
    onProgress(i / groups.length);
    const out = await PDFDocument.create();
    for (const page of await out.copyPages(source, group)) out.addPage(page);
    files.push(await out.save());
  }
  return { files };
}

/** images: JPEG or PNG bytes, already upright, in page order. */
export async function imagesToPdf(images, { a4 = false } = {}, onProgress = () => {}) {
  const doc = await PDFDocument.create();
  for (const [i, bytes] of images.entries()) {
    onProgress(i / images.length);
    // PDF readers ignore a photo's metadata, but it can hold where it was taken.
    const picture = isJpeg(bytes) ? await doc.embedJpg(stripJpegMetadata(bytes)) : await doc.embedPng(bytes);
    if (!a4) {
      doc.addPage([picture.width, picture.height]).drawImage(picture, {
        x: 0, y: 0, width: picture.width, height: picture.height,
      });
      continue;
    }
    const size = picture.width > picture.height ? [A4[1], A4[0]] : A4;
    const margin = 28;
    const fit = Math.min(1, (size[0] - margin * 2) / picture.width, (size[1] - margin * 2) / picture.height);
    const [w, h] = [picture.width * fit, picture.height * fit];
    doc.addPage(size).drawImage(picture, { x: (size[0] - w) / 2, y: (size[1] - h) / 2, width: w, height: h });
  }
  return { bytes: await doc.save(), pages: images.length };
}
