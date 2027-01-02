# Suites

Image and PDF tools that run inside your browser. Nothing is uploaded, and after the first visit it works with the internet off.

**Open it:** https://suites-sit.netlify.app

| | |
|---|---|
| **Images** | Compress (by quality, or to an exact size in KB), crop, convert between JPG, PNG and WebP, turn into a PDF |
| **Arrange PDFs** | Merge, split, organise pages (remove, rotate, reorder), crop |
| **Write on PDFs** | Edit (text, highlights, pictures, drawings), sign, fill in forms, page numbers, watermark |
| **Shrink and convert PDFs** | Compress several at once, save pages as JPG or PNG, PDF to Word, Markdown or text, read scans (OCR) in English, Hindi and Marathi |
| **Lock and check PDFs** | Protect with a password (AES-256), unlock, redact, compare the words in two versions, repair |

A finished file can go straight into the next tool.

## Why your files stay with you

There is no server code. The site's Content Security Policy also tells the browser to refuse connections to any other address, and a test checks that it does. Everything the app needs, including fonts and the PDF engine, is served from the same site.

## Limits

- 50 MB and 100 megapixels per image, 200 MB per PDF.
- There is no Word, Excel or PowerPoint to PDF. Doing that well needs an office program on a server, and this site has no server.
- PDF to Word carries over words, headings, lists and simple tables, not pictures, columns or exact positions.
- Signing puts a picture of a signature on the page. It is not a certificate-based digital signature.
- Redacted pages become pictures, so nothing stays underneath. Cropping only hides what is outside the frame.
- Reading scans fetches about 7 MB the first time, then works offline. Handwriting is not read well.
- Form boxes take English and Western European letters only.
- Password-protected PDFs must go through Unlock first, with the password.
- PDF compression leaves CMYK, indexed and masked images alone, because changing them could alter their colours.
- Compressing or editing a PDF breaks digital signatures. Merging and page editing do not keep bookmarks.

## Run it

Needs Node 22 or later.

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests |
| `npm run build` | Production build in `dist/` |
| `npm run test:e2e` | Runs every tool in Chrome with real files (build first) |
| `npm run lint` | ESLint |

## How it is built

React and Vite. Heavy work happens in a Web Worker (`src/engine/worker.js`) so the page never freezes. `src/engine` has no React in it; `src/tools` has one file per tool. PDFs are edited with pdf-lib and drawn with PDF.js. Passwords and repair use qpdf, and OCR uses Tesseract, both compiled to WebAssembly and served from this site.

Security headers live in `security-headers.mjs` and `netlify.toml`; a unit test keeps them the same.
