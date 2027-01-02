import { lazy } from 'react';

const image = (path, name, blurb, page, more) => ({ path, kind: 'image', group: 'Images', name, blurb, page: lazy(page), ...more });
const pdf = (group) => (path, name, blurb, page, more) => ({ path, kind: 'pdf', group, single: true, name, blurb, page: lazy(page), ...more });
const arrange = pdf('Arrange PDFs');
const change = pdf('Write on PDFs');
const convert = pdf('Shrink and convert PDFs');
const secure = pdf('Lock and check PDFs');

/** Every tool, in menu order. `kind` is the file type it takes. */
export const TOOLS = [
  image('/compress', 'Compress images', 'Shrink by quality, or down to an exact size in KB.', () => import('./CompressImage')),
  image('/crop', 'Crop an image', 'Cut to any shape, or to a set ratio.', () => import('./CropImage'), { single: true }),
  image('/convert', 'Convert images', 'Switch between JPG, PNG and WebP.', () => import('./ConvertImage')),
  image('/img-to-pdf', 'Images to PDF', 'Bind photos or scans into one document.', () => import('./ImagesToPdf')),
  arrange('/pdf-merge', 'Merge PDFs', 'Stitch several PDFs together in any order.', () => import('./MergePdfs'), { single: false }),
  arrange('/pdf-split', 'Split a PDF', 'Cut it into single pages, equal parts or ranges.', () => import('./SplitPdf')),
  arrange('/pdf-pages', 'Organise PDF pages', 'Pull out, remove, rotate or reorder pages.', () => import('./EditPages')),
  arrange('/pdf-crop', 'Crop a PDF', 'Trim the margins on one page or all of them.', () => import('./CropPdf')),
  change('/pdf-edit', 'Edit a PDF', 'Add text, highlights, pictures and drawings.', () => import('./EditPdf')),
  change('/pdf-sign', 'Sign a PDF', 'Draw, type or photograph your signature.', () => import('./SignPdf')),
  change('/pdf-form', 'Fill in a PDF form', 'Type straight into the boxes.', () => import('./FillForm')),
  change('/pdf-numbers', 'Add page numbers', 'Six positions, three styles, any starting number.', () => import('./PageNumbers')),
  change('/pdf-watermark', 'Add a watermark', 'Words or a logo across every page.', () => import('./Watermark')),
  convert('/pdf-compress', 'Compress PDFs', 'Shrinks the pictures. Text stays sharp and selectable.', () => import('./CompressPdf'), { single: false }),
  convert('/pdf-to-img', 'PDF to images', 'Save each page as a JPG or PNG.', () => import('./PdfToImages')),
  convert('/pdf-to-word', 'PDF to Word', 'Or to Markdown or plain text.', () => import('./PdfToWord')),
  convert('/pdf-ocr', 'Read a scan', 'Make scans searchable, in English, Hindi or Marathi.', () => import('./ReadScan')),
  secure('/pdf-protect', 'Protect a PDF', 'Lock it with a password.', () => import('./ProtectPdf')),
  secure('/pdf-unlock', 'Unlock a PDF', 'Remove a password you know.', () => import('./UnlockPdf')),
  secure('/pdf-redact', 'Redact a PDF', 'Cut private details out for good.', () => import('./RedactPdf')),
  secure('/pdf-compare', 'Compare two PDFs', 'See which words changed.', () => import('./ComparePdfs'), { single: false }),
  secure('/pdf-repair', 'Repair a PDF', 'Rebuild a file that will not open.', () => import('./RepairPdf')),
];

export const GROUPS = [...new Set(TOOLS.map((tool) => tool.group))];
