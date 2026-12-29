import { looksLikePdf } from './bytes';
import { ToolError } from './errors';

const MAX_PIXELS = 100_000_000;
export const MAX_IMAGE_BYTES = 50 * 1024 * 1024;
export const MAX_PDF_BYTES = 200 * 1024 * 1024;

let worker;
let nextId = 1;
const waiting = new Map();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const call = waiting.get(data.id);
    if (!call) return;
    if ('progress' in data) return call.onProgress?.(data.progress);
    waiting.delete(data.id);
    if (data.error) call.reject(new ToolError(data.error));
    else call.resolve(data.result);
  };
  worker.onerror = () => {
    // Usually out of memory. Fail what was running and start fresh next time.
    for (const call of waiting.values()) {
      call.reject(new ToolError('Your browser ran out of room for this file. Try a smaller one.'));
    }
    waiting.clear();
    worker.terminate();
    worker = undefined;
  };
  return worker;
}

export function run(job, args, { transfer = [], onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ id, job, args }, transfer);
  });
}

/** Read any image the browser understands, upright, with a size limit. */
export async function decode(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    bitmap = await decodeWithElement(file); // SVG, and formats only <img> knows
  }
  if (bitmap.width * bitmap.height > MAX_PIXELS) {
    bitmap.close();
    throw new ToolError(`${file.name} is over 100 megapixels, too large to process here.`);
  }
  return bitmap;
}

async function decodeWithElement(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const width = img.naturalWidth || 1024;
    const height = img.naturalHeight || 1024;
    if (width * height > MAX_PIXELS) throw new ToolError(`${file.name} is too large to process here.`);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(img, 0, 0, width, height);
    return await createImageBitmap(canvas);
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError(`${file.name} is not an image this browser can open.`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const readBytes = async (file) => new Uint8Array(await file.arrayBuffer());

/** Sort dropped files into usable ones and reasons for the rest. */
export async function checkFiles(files, kind) {
  const limit = kind === 'pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
  const good = [];
  const problems = [];
  for (const file of files) {
    const isPdf = looksLikePdf(new Uint8Array(await file.slice(0, 1100).arrayBuffer()));
    if (file.size === 0) problems.push(`${file.name} is empty.`);
    else if (file.size > limit) problems.push(`${file.name} is over the ${limit / 1048576} MB limit.`);
    else if (kind === 'pdf' ? !isPdf : isPdf || !file.type.startsWith('image/')) {
      problems.push(`${file.name} is not ${kind === 'pdf' ? 'a PDF' : 'an image'}.`);
    } else good.push(file);
  }
  return { good, problems };
}
