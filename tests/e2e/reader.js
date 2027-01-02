// Reads results with PDF.js in Node, apart from the app that made them.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

/** Per page: size as seen, and each word run with its place from the top left. */
export async function readPdf(data, password) {
  const task = getDocument({ data: new Uint8Array(data), password, verbosity: 0, standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/' });
  const pdf = await task.promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const view = page.getViewport({ scale: 1 });
    const { items } = await page.getTextContent();
    pages.push({
      w: view.width,
      h: view.height,
      words: items.filter((item) => item.str.trim()).map((item) => {
        const [x, y] = view.convertToViewportPoint(item.transform[4], item.transform[5]);
        return { text: item.str, x, y };
      }),
      text: items.map((item) => item.str).join(' '),
    });
  }
  await task.destroy();
  return pages;
}
