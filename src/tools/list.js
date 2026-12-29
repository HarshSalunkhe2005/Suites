import { lazy } from 'react';

/** Every tool, in menu order. `kind` is the file type it takes. */
export const TOOLS = [
  { path: '/compress', kind: 'image', name: 'Compress images', blurb: 'Shrink by quality, or down to an exact size in KB.', page: lazy(() => import('./CompressImage')) },
  { path: '/crop', kind: 'image', single: true, name: 'Crop an image', blurb: 'Cut to any shape, or to a set ratio.', page: lazy(() => import('./CropImage')) },
  { path: '/convert', kind: 'image', name: 'Convert images', blurb: 'Switch between JPG, PNG and WebP.', page: lazy(() => import('./ConvertImage')) },
  { path: '/img-to-pdf', kind: 'image', name: 'Images to PDF', blurb: 'Bind photos or scans into one document.', page: lazy(() => import('./ImagesToPdf')) },
  { path: '/pdf-compress', kind: 'pdf', single: true, name: 'Compress a PDF', blurb: 'Shrinks the pictures. Text stays sharp and selectable.', page: lazy(() => import('./CompressPdf')) },
  { path: '/pdf-merge', kind: 'pdf', name: 'Merge PDFs', blurb: 'Stitch several PDFs together in any order.', page: lazy(() => import('./MergePdfs')) },
  { path: '/pdf-pages', kind: 'pdf', single: true, name: 'Edit PDF pages', blurb: 'Pull out, remove, rotate or reorder pages.', page: lazy(() => import('./EditPages')) },
  { path: '/pdf-to-img', kind: 'pdf', single: true, name: 'PDF to images', blurb: 'Save each page as a JPG or PNG.', page: lazy(() => import('./PdfToImages')) },
];
