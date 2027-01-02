import { useState } from 'react';
import { pageNumberMarks } from '../engine/marks';
import Choice from '../ui/Choice';
import Preview from '../ui/Preview';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { usePdf } from '../ui/usePdf';
import { plural } from './batch';
import { savePdf } from './saving';

const PLACES = [
  ['top-left', 'Top left'], ['top-center', 'Top middle'], ['top-right', 'Top right'],
  ['bottom-left', 'Bottom left'], ['bottom-center', 'Bottom middle'], ['bottom-right', 'Bottom right'],
];

export default function PageNumbers() {
  const table = useTable('pdf', true);
  const job = useJob();
  const [options, setOptions] = useState({ where: 'bottom-center', style: 'plain', size: 11, start: '1', skipFirst: false });
  const file = table.items[0]?.file;
  const doc = usePdf(file);
  const start = Number(options.start);
  const valid = Number.isInteger(start) && start >= 0 && start <= 99999 && options.start !== '';
  const marks = valid ? pageNumberMarks(doc.sizes, { ...options, start }) : [];
  const set = (name) => (value) => {
    job.reset();
    setOptions((old) => ({ ...old, [name]: value }));
  };

  const go = () => job.start((onProgress) => savePdf(file, 'stampPdf', { marks }, {
    suffix: 'numbered', title: `${plural(marks.length, 'page')} numbered`, onProgress,
  }));

  return (
    <ToolPage
      title="Add page numbers"
      intro="Pick a spot and a style. The preview shows exactly where the number lands."
      kind="pdf" single table={table} job={job} onRun={go} action="Add numbers"
      blocked={doc.blocked || (!valid ? 'Start from a whole number, 0 or more.' : marks.length === 0 ? 'There is no page left to number.' : '')}
      preview={<Preview key={table.items[0]?.key} doc={doc} marks={marks} />}
    >
      <div className="thirds"><Choice label="Where" value={options.where} onChange={set('where')} options={PLACES} /></div>
      <Choice label="Style" value={options.style} onChange={set('style')} options={[['plain', '1'], ['page', 'Page 1'], ['of', '1 of 9']]} />
      <Choice label="Size" value={options.size} onChange={set('size')} options={[[9, 'Small'], [11, 'Medium'], [14, 'Large']]} />
      <label className="field">
        <span className="field-label">Start from</span>
        <input type="number" min="0" value={options.start} onChange={(e) => set('start')(e.target.value)} />
      </label>
      <label className="tick">
        <input type="checkbox" checked={options.skipFirst} onChange={(e) => set('skipFirst')(e.target.checked)} />
        Leave the first page (a cover) without a number
      </label>
    </ToolPage>
  );
}
