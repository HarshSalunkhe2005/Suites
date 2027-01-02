import { readBytes, run } from '../engine/client';
import { baseName, safeName } from '../engine/names';

/** Run one PDF job on a file and shape the answer for the result card. */
export async function savePdf(file, job, args, { suffix, title, detail, onProgress, ...rest }) {
  const input = await readBytes(file);
  const out = await run(job, { bytes: input, ...args }, { transfer: [input.buffer], onProgress });
  return {
    blob: new Blob([out.bytes], { type: 'application/pdf' }),
    name: `${safeName(baseName(file.name))}-${suffix}.pdf`,
    title: typeof title === 'function' ? title(out) : title,
    detail: typeof detail === 'function' ? detail(out) : detail,
    ...rest,
  };
}
