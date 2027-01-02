import { useEffect, useState } from 'react';
import { userMessage } from '../engine/errors';
import { openPdf } from '../engine/viewer';

const NONE = { file: null, pdf: null, sizes: [], error: '' };

/** Open a PDF for previews. sizes: each page as seen, in points. */
export function usePdf(file) {
  const [state, setState] = useState(NONE);
  useEffect(() => {
    if (!file) return undefined;
    let live = true;
    let close = () => {};
    (async () => {
      try {
        const opened = await openPdf(file);
        close = opened.close;
        if (!live) return close();
        const sizes = [];
        for (let i = 1; i <= opened.pdf.numPages && live; i++) {
          const { width, height } = (await opened.pdf.getPage(i)).getViewport({ scale: 1 });
          sizes.push({ w: width, h: height });
        }
        if (live) setState({ file, pdf: opened.pdf, sizes, error: '' });
      } catch (error) {
        if (live) setState({ ...NONE, file, error: userMessage(error) });
      }
      return undefined;
    })();
    return () => {
      live = false;
      close();
    };
  }, [file]);
  const current = state.file === file ? state : NONE;
  return { ...current, blocked: current.error || (current.pdf ? '' : 'Opening the PDF…') };
}
