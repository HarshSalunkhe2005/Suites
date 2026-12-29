import { ToolError } from './errors';

const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const extensionFor = (type) => EXTENSION[type];

function draw(bitmap, width, height, opaque) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ToolError('This image is too large for your browser to process.');
  if (opaque) {
    // JPG has no transparency. White looks right on paper; the default is black.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

async function toBlob(canvas, type, quality) {
  const blob = await canvas.convertToBlob({ type, quality });
  if (blob.type !== type) {
    throw new ToolError(`This browser cannot save ${extensionFor(type).toUpperCase()} files. Pick another format.`);
  }
  return blob;
}

export function encode(bitmap, { type, quality = 0.9, scale = 1 }) {
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  return toBlob(draw(bitmap, width, height, type === 'image/jpeg'), type, quality);
}

/** Best quality that fits. Shrinks the picture only when quality is not enough. */
export async function encodeToSize(bitmap, { type, targetBytes }) {
  const FLOOR = 0.4;
  for (let scale = 1; Math.min(bitmap.width, bitmap.height) * scale >= 16; scale *= 0.8) {
    const canvas = draw(
      bitmap,
      Math.max(1, Math.round(bitmap.width * scale)),
      Math.max(1, Math.round(bitmap.height * scale)),
      type === 'image/jpeg',
    );
    let best = await toBlob(canvas, type, FLOOR);
    if (best.size > targetBytes) continue;
    let low = FLOOR;
    let high = 0.95;
    for (let i = 0; i < 7; i++) {
      const quality = (low + high) / 2;
      const blob = await toBlob(canvas, type, quality);
      if (blob.size <= targetBytes) {
        low = quality;
        if (blob.size > best.size) best = blob;
        if (blob.size > targetBytes * 0.96) break;
      } else high = quality;
    }
    return best;
  }
  throw new ToolError('That size is too small for this image. Try a larger one.');
}

export function crop(bitmap, { x, y, width, height, type }) {
  const left = Math.min(Math.max(0, Math.round(x)), bitmap.width - 1);
  const top = Math.min(Math.max(0, Math.round(y)), bitmap.height - 1);
  const w = Math.max(1, Math.min(Math.round(width), bitmap.width - left));
  const h = Math.max(1, Math.min(Math.round(height), bitmap.height - top));
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext('2d').drawImage(bitmap, left, top, w, h, 0, 0, w, h);
  return toBlob(canvas, type, 0.95);
}
