import { userMessage } from './errors';
import { crop, encode, encodeToSize } from './image';
import { compressPdf, imagesToPdf, mergePdfs, rebuildPdf, splitPdf } from './pdf';
import { addTextLayers, cropPdf, replacePages, stampPdf } from './stamp';

const jobs = {
  encode: ({ bitmap, options }) => encode(bitmap, options),
  encodeToSize: ({ bitmap, options }) => encodeToSize(bitmap, options),
  crop: ({ bitmap, options }) => crop(bitmap, options),
  compressPdf: ({ bytes, level, name }, progress) => compressPdf(bytes, level, progress, name),
  mergePdfs: ({ files }, progress) => mergePdfs(files, progress),
  rebuildPdf: ({ bytes, pages }) => rebuildPdf(bytes, pages),
  imagesToPdf: ({ images, options }, progress) => imagesToPdf(images, options, progress),
  splitPdf: ({ bytes, groups }, progress) => splitPdf(bytes, groups, progress),
  stampPdf: ({ bytes, marks, pictures }, progress) => stampPdf(bytes, marks, pictures, progress),
  replacePages: ({ bytes, pictures }) => replacePages(bytes, pictures),
  addTextLayers: ({ bytes, layers }) => addTextLayers(bytes, layers),
  cropPdf: ({ bytes, box, pages }) => cropPdf(bytes, box, pages),
  fillForm: async ({ bytes, values, lock }) => (await import('./form')).fillForm(bytes, values, lock),
  protectPdf: async ({ bytes, password }) => (await import('./secure')).protectPdf(bytes, password),
  unlockPdf: async ({ bytes, password }) => (await import('./secure')).unlockPdf(bytes, password),
  repairPdf: async ({ bytes }) => (await import('./secure')).repairPdf(bytes),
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
