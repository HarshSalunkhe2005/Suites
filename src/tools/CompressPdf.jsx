import { useState } from 'react';
import { readBytes, run } from '../engine/client';
import { baseName, safeName } from '../engine/names';
import Choice from '../ui/Choice';
import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural } from './batch';

export default function CompressPdf() {
  const table = useTable('pdf', true);
  const job = useJob();
  const [level, setLevel] = useState('balanced');
  const file = table.items[0]?.file;

  const go = () => job.start(async (onProgress) => {
    const input = await readBytes(file);
    const { bytes, shrunk } = await run('compressPdf', { bytes: input, level }, { transfer: [input.buffer], onProgress });
    const same = bytes.length >= file.size;
    return {
      blob: new Blob([bytes], { type: 'application/pdf' }),
      name: `${safeName(baseName(file.name))}-small.pdf`,
      before: file.size,
      title: same ? 'Already as small as it gets' : 'PDF cut down',
      detail: shrunk ? `${plural(shrunk, 'picture')} recompressed.` : '',
    };
  });

  return (
    <ToolPage
      title="Compress a PDF"
      intro="Pictures are recompressed. Text is left alone, so it stays sharp, selectable and searchable."
      kind="pdf" single table={table} job={job} onRun={go} action="Compress PDF"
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
