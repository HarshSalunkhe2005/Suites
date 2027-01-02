import { toLines } from './extract';

/** Lines of every page, in reading order. */
export async function readLines(pdf, progress = () => {}) {
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    progress(i / pdf.numPages);
    const page = await pdf.getPage(i);
    const { items } = await page.getTextContent();
    const bold = new Map();
    try {
      await page.getOperatorList(); // loads the fonts, which know if they are bold
      for (const name of new Set(items.map((item) => item.fontName))) {
        if (page.commonObjs.has(name)) bold.set(name, Boolean(page.commonObjs.get(name).bold));
      }
    } catch {
      // Bold only helps find headings. The text is complete without it.
    }
    pages.push(toLines(items, (name) => bold.get(name) ?? false));
    page.cleanup();
  }
  return pages;
}
