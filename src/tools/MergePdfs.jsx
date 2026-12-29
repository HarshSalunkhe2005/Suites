import { useState } from 'react';
import { readBytes, run } from '../engine/client';
import { safeName } from '../engine/names';
import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural } from './batch';

export default function MergePdfs() {
  const table = useTable('pdf');
  const job = useJob();
  const [name, setName] = useState('');

  const go = () => job.start(async (onProgress) => {
    const files = [];
    for (const { file } of table.items) files.push({ name: file.name, bytes: await readBytes(file) });
    const { bytes, pages } = await run('mergePdfs', { files }, { transfer: files.map((f) => f.bytes.buffer), onProgress });
    return {
      blob: new Blob([bytes], { type: 'application/pdf' }),
      name: `${safeName(name, 'merged')}.pdf`,
      title: `${plural(files.length, 'file')} stitched together`,
      detail: `${plural(pages, 'page')} in all.`,
    };
  });

  return (
    <ToolPage
      title="Merge PDFs"
      intro="Put the files in order, then join them into one."
      kind="pdf" table={table} job={job} onRun={go} action={`Merge ${plural(table.items.length, 'PDF')}`}
      blocked={table.items.length < 2 ? 'Add at least one more PDF to merge.' : ''}
      preview={<FileList table={table} job={job} ordered />}
    >
      <label className="field">
        <span className="field-label">File name (optional)</span>
        <input type="text" maxLength={100} placeholder="merged" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
    </ToolPage>
  );
}
