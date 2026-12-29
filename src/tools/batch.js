import { decode, run } from '../engine/client';
import { baseName, safeName } from '../engine/names';
import { extensionFor } from '../engine/image';
import { zipBlobs } from '../engine/zip';

async function runOn(file, job, options) {
  const bitmap = await decode(file);
  return run(job, { bitmap, options }, { transfer: [bitmap] });
}

/** For a file that was already well packed, when re-saving made it no smaller. */
async function tighter(file, type, fallback) {
  // PNG has no quality to lower, so the original is the best there is.
  if (type === 'image/png') return file;
  try {
    // Never return the original photo: it would still hold its location.
    return await runOn(file, 'encodeToSize', { type, targetBytes: file.size - 1 });
  } catch {
    return fallback;
  }
}

/** Run every image through one job. One file downloads as is, more as a ZIP. */
export async function processImages(items, { suffix, jobFor, title }, onProgress) {
  const done = [];
  for (const [i, { file }] of items.entries()) {
    onProgress(i / items.length);
    const { job, options } = jobFor(file);
    let blob = await runOn(file, job, options);
    const sameShape = job === 'encode' && (options.scale ?? 1) === 1 && file.type === options.type;
    if (suffix === 'small' && sameShape && blob.size >= file.size) {
      blob = await tighter(file, options.type, blob);
    }
    done.push({ name: `${safeName(baseName(file.name))}-${suffix}.${extensionFor(options.type)}`, blob });
  }
  const before = items.reduce((sum, { file }) => sum + file.size, 0);
  if (done.length === 1) return { ...done[0], before, title: title(1) };
  return { blob: await zipBlobs(done), name: `suites-${suffix}.zip`, before, title: title(done.length) };
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
