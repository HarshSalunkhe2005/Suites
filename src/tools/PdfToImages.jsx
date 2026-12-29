import { useState } from 'react';
import { ToolError } from '../engine/errors';
import { extensionFor } from '../engine/image';
import { baseName, parsePages, safeName } from '../engine/names';
import { zipBlobs } from '../engine/zip';
import Choice from '../ui/Choice';
import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural } from './batch';

export default function PdfToImages() {
  const table = useTable('pdf', true);
  const job = useJob();
  const [type, setType] = useState('image/jpeg');
  const [dpi, setDpi] = useState(150);
  const [range, setRange] = useState('');
  const file = table.items[0]?.file;

  const go = () => job.start(async (progress) => {
    const { canvasBlob, openPdf, renderPage } = await import('../engine/viewer');
    const { pdf, close } = await openPdf(file);
    try {
      const count = pdf.numPages;
      const pages = range.trim() ? parsePages(range, count) : Array.from({ length: count }, (_, i) => i);
      if (!pages) throw new ToolError(`Write pages like 1-3, 5. This PDF has ${plural(count, 'page')}.`);
      const base = safeName(baseName(file.name));
      const digits = String(count).length;
      const done = [];
      for (const [i, index] of pages.entries()) {
        progress(i / pages.length);
        const canvas = await renderPage(pdf, index + 1, { scale: dpi / 72 });
        const number = String(index + 1).padStart(digits, '0');
        done.push({ name: `${base}-${number}.${extensionFor(type)}`, blob: await canvasBlob(canvas, type, 0.92) });
      }
      const title = `${plural(done.length, 'page')} saved as ${extensionFor(type).toUpperCase()}`;
      if (done.length === 1) return { ...done[0], title };
      return { blob: await zipBlobs(done), name: `${base}-pages.zip`, title };
    } finally {
      close();
    }
  });

  return (
    <ToolPage
      title="PDF to images"
      intro="Each page becomes a picture. More than one page comes as a ZIP."
      kind="pdf" single table={table} job={job} onRun={go} action="Save as images"
      preview={<FileList table={table} job={job} />}
    >
      <Choice label="Save as" value={type} onChange={setType} options={[['image/jpeg', 'JPG'], ['image/png', 'PNG']]} />
      <Choice label="Resolution" value={dpi} onChange={setDpi} options={[[96, 'Screen', '96 dpi'], [150, 'Clear', '150 dpi'], [300, 'Print', '300 dpi']]} />
      <label className="field">
        <span className="field-label">Pages (optional)</span>
        <input type="text" placeholder="All, or 1-3, 5" value={range} onChange={(e) => setRange(e.target.value)} />
      </label>
    </ToolPage>
  );
}
