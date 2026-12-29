import { zip } from 'fflate';
import { uniqueNames } from './names';

/** files: [{ name, blob }]. Stored, not deflated: these are already compressed. */
export async function zipBlobs(files) {
  const names = uniqueNames(files.map((file) => file.name));
  const entries = {};
  for (const [i, { blob }] of files.entries()) {
    entries[names[i]] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  }
  const data = await new Promise((resolve, reject) => {
    zip(entries, (error, out) => (error ? reject(error) : resolve(out)));
  });
  return new Blob([data], { type: 'application/zip' });
}
