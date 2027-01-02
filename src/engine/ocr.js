import { createWorker, OEM } from 'tesseract.js';

const at = (path) => new URL(`${import.meta.env.BASE_URL}ocr/${path}`, window.location.href).href;

/** languages: ['eng', 'hin']. Everything is loaded from this site. */
export function startReader(languages) {
  return createWorker(languages, OEM.LSTM_ONLY, {
    workerPath: at('worker.min.js'),
    corePath: at('core'),
    langPath: at('lang'),
    workerBlobURL: false,
    cacheMethod: 'none', // the service worker already keeps these files
    errorHandler: () => {},
  });
}

/** Returns the text, and a one-page PDF holding only that text, invisibly. */
export async function readPage(reader, canvas) {
  const { data } = await reader.recognize(canvas, { pdfTextOnly: true }, { text: true, pdf: true });
  return { text: data.text, layer: new Uint8Array(data.pdf), confidence: data.confidence };
}
