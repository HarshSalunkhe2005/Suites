import { useState } from 'react';
import { readBytes, run } from '../engine/client';
import { baseName, parseGroups, safeName } from '../engine/names';
import { zipBlobs } from '../engine/zip';
import Choice from '../ui/Choice';
import Preview from '../ui/Preview';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { usePdf } from '../ui/usePdf';
import { plural } from './batch';

export default function SplitPdf() {
  const table = useTable('pdf', true);
  const job = useJob();
  const [how, setHow] = useState('each');
  const [every, setEvery] = useState('2');
  const [ranges, setRanges] = useState('');
  const file = table.items[0]?.file;
  const doc = usePdf(file);
  const count = doc.sizes.length;

  const step = how === 'each' ? 1 : Math.floor(Number(every));
  let groups = null;
  if (count && how === 'ranges') groups = parseGroups(ranges, count);
  else if (count && step >= 1) {
    groups = Array.from({ length: Math.ceil(count / step) }, (_, i) =>
      Array.from({ length: Math.min(step, count - i * step) }, (__, j) => i * step + j));
  }
  const help = how === 'ranges'
    ? `Write pages like 1-3, 5. Each part becomes a file. This PDF has ${plural(count, 'page')}.`
    : 'Write how many pages go in each file.';

  const go = () => job.start(async (onProgress) => {
    const bytes = await readBytes(file);
    const { files } = await run('splitPdf', { bytes, groups }, { transfer: [bytes.buffer], onProgress });
    const base = safeName(baseName(file.name));
    const digits = String(count).length;
    const label = (group) => [...new Set([group[0], group.at(-1)])].map((n) => String(n + 1).padStart(digits, '0')).join('-');
    const done = files.map((data, i) => ({ name: `${base}-${label(groups[i])}.pdf`, blob: new Blob([data], { type: 'application/pdf' }) }));
    const title = `Split into ${plural(done.length, 'file')}`;
    if (done.length === 1) return { ...done[0], title: `${plural(groups[0].length, 'page')} taken out` };
    return { blob: await zipBlobs(done), name: `${base}-split.zip`, title };
  });

  return (
    <ToolPage
      title="Split a PDF"
      intro="Cut one PDF into several. More than one file comes as a ZIP."
      kind="pdf" single table={table} job={job} onRun={go}
      action={groups?.length ? `Make ${plural(groups.length, 'file')}` : 'Split PDF'}
      blocked={doc.blocked || (groups ? '' : help)}
      preview={<Preview key={table.items[0]?.key} doc={doc} marks={[]} />}
    >
      <Choice label="Cut" value={how} onChange={(v) => { job.reset(); setHow(v); }} options={[['each', 'Every page'], ['every', 'Every few pages'], ['ranges', 'Pages I choose']]} />
      {how === 'every' && (
        <label className="field">
          <span className="field-label">Pages in each file</span>
          <input type="number" min="1" max={count || 1} value={every} onChange={(e) => { job.reset(); setEvery(e.target.value); }} />
        </label>
      )}
      {how === 'ranges' && (
        <label className="field">
          <span className="field-label">Pages</span>
          <input type="text" placeholder="1-3, 5" value={ranges} onChange={(e) => { job.reset(); setRanges(e.target.value); }} />
        </label>
      )}
    </ToolPage>
  );
}
