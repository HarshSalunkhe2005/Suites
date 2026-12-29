import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { readBytes } from './client';
import { ToolError } from './errors';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const MAX_CANVAS = 40_000_000;

export async function openPdf(file) {
  const base = `${import.meta.env.BASE_URL}pdfjs/`;
  const task = pdfjs.getDocument({
    data: await readBytes(file),
    cMapUrl: `${base}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${base}standard_fonts/`,
    wasmUrl: `${base}wasm/`,
    iccUrl: `${base}iccs/`,
    enableXfa: false,
  });
  try {
    const pdf = await task.promise;
    return { pdf, close: () => task.destroy() };
  } catch (error) {
    task.destroy();
    if (error?.name === 'PasswordException') {
      throw new ToolError(`${file.name} is password protected. Remove the password first.`);
    }
    throw new ToolError(`${file.name} is damaged and cannot be read.`);
  }
}

/** Draw one page. Pass scale, or width in CSS pixels for a thumbnail. */
export async function renderPage(pdf, number, { scale, width }) {
  const page = await pdf.getPage(number);
  const natural = page.getViewport({ scale: 1 });
  const wanted = scale ?? width / natural.width;
  const cap = Math.sqrt(MAX_CANVAS / (natural.width * natural.height));
  const viewport = page.getViewport({ scale: Math.min(wanted, cap) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  await page.render({ canvas, viewport, background: '#fff' }).promise;
  page.cleanup();
  return canvas;
}

export const canvasBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      canvas.width = 0; // free the memory now, not at the next collection
      if (blob) resolve(blob);
      else reject(new ToolError('A page was too large to draw. Try a lower resolution.'));
    }, type, quality);
  });
