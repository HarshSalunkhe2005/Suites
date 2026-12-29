import { userMessage } from './errors';
import { crop, encode, encodeToSize } from './image';
import { compressPdf, imagesToPdf, mergePdfs, rebuildPdf } from './pdf';

const jobs = {
  encode: ({ bitmap, options }) => encode(bitmap, options),
  encodeToSize: ({ bitmap, options }) => encodeToSize(bitmap, options),
  crop: ({ bitmap, options }) => crop(bitmap, options),
  compressPdf: ({ bytes, level }, progress) => compressPdf(bytes, level, progress),
  mergePdfs: ({ files }, progress) => mergePdfs(files, progress),
  rebuildPdf: ({ bytes, pages }) => rebuildPdf(bytes, pages),
  imagesToPdf: ({ images, options }, progress) => imagesToPdf(images, options, progress),
};

self.onmessage = async ({ data: { id, job, args } }) => {
  try {
    const result = await jobs[job](args, (progress) => self.postMessage({ id, progress }));
    self.postMessage({ id, result });
  } catch (error) {
    if (error?.name !== 'ToolError') console.error(error);
    self.postMessage({ id, error: userMessage(error) });
  } finally {
    args.bitmap?.close();
  }
};
