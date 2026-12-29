# Suites

Image and PDF tools that run inside your browser. Nothing is uploaded, and after the first visit it works with the internet off.

**Open it:** https://suites-sit.netlify.app

| Images | PDFs |
|---|---|
| Compress by quality, or to an exact size in KB | Compress (only the pictures; text stays text) |
| Crop, free or to a set ratio | Merge in any order |
| Convert between JPG, PNG and WebP | Remove, rotate and reorder pages |
| Turn images into a PDF | Save pages as JPG or PNG |

## Why your files stay with you

There is no server code. The site's Content Security Policy also tells the browser to refuse connections to any other address, and a test checks that it does. Everything the app needs, including fonts and the PDF engine, is served from the same site.

## Limits

- 50 MB and 100 megapixels per image, 200 MB per PDF.
- Password-protected PDFs are refused. Remove the password first.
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

React and Vite. Heavy work happens in a Web Worker (`src/engine/worker.js`) so the page never freezes. `src/engine` has no React in it; `src/tools` has one file per tool. PDFs are edited with pdf-lib and drawn with PDF.js.

Security headers live in `security-headers.mjs` and `netlify.toml`; a unit test keeps them the same.
