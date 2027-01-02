import { useState } from 'react';
import { readBytes, run } from '../engine/client';
import { baseName, safeName } from '../engine/names';
import { zipBlobs } from '../engine/zip';
import Choice from '../ui/Choice';
import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural } from './batch';

export default function CompressPdf() {
  const table = useTable('pdf');
  const job = useJob();
  const [level, setLevel] = useState('balanced');
  const count = table.items.length;

  const go = () => job.start(async (onProgress) => {
    const done = [];
    let pictures = 0;
    for (const [i, { file }] of table.items.entries()) {
      const input = await readBytes(file);
      const { bytes, shrunk } = await run('compressPdf', { bytes: input, level, name: file.name }, {
        transfer: [input.buffer], onProgress: (part) => onProgress((i + part) / count),
      });
      pictures += shrunk;
      done.push({ name: `${safeName(baseName(file.name))}-small.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }) });
    }
    const before = table.items.reduce((sum, { file }) => sum + file.size, 0);
    const same = done.reduce((sum, { blob }) => sum + blob.size, 0) >= before;
    const rest = {
      before,
      title: same ? 'Already as small as it gets' : count === 1 ? 'PDF cut down' : `${count} PDFs cut down`,
      detail: pictures ? `${plural(pictures, 'picture')} recompressed.` : '',
    };
    if (count === 1) return { ...done[0], ...rest };
    return { blob: await zipBlobs(done), name: 'suites-small.zip', ...rest };
  });

  return (
    <ToolPage
      title="Compress PDFs"
      intro="Pictures are recompressed. Text is left alone, so it stays sharp, selectable and searchable."
      kind="pdf" table={table} job={job} onRun={go} action={count > 1 ? `Compress ${count} PDFs` : 'Compress PDF'}
      note="Compressing breaks digital signatures."
      preview={<FileList table={table} job={job} />}
    >
      <Choice
        label="How much" value={level} onChange={setLevel}
        options={[['lossless', 'Lossless', 'No visible change'], ['balanced', 'Balanced', 'Good for sharing'], ['max', 'Smallest', 'Pictures get softer']]}
      />
    </ToolPage>
  );
}
