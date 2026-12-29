import { useState } from 'react';
import Choice from '../ui/Choice';
import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural, processImages } from './batch';

const LABEL = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP' };

export default function ConvertImage() {
  const table = useTable('image');
  const job = useJob();
  const [picked, setPicked] = useState(null);
  const [quality, setQuality] = useState(0.9);
  // Suggest something other than what they already have.
  const type = picked ?? (table.items[0]?.file.type === 'image/jpeg' ? 'image/png' : 'image/jpeg');

  const go = () => job.start((progress) => processImages(table.items, {
    suffix: 'converted',
    title: (n) => `${plural(n, 'image')} saved as ${LABEL[type]}`,
    jobFor: () => ({ job: 'encode', options: { type, quality } }),
  }, progress));

  return (
    <ToolPage
      title="Convert images"
      intro="Open JPG, PNG, WebP, GIF, SVG or AVIF and save it as the format you need."
      kind="image" table={table} job={job} onRun={go}
      action={`Convert to ${LABEL[type]}`}
      note={type === 'image/jpeg' ? 'JPG has no transparency, so clear areas turn white.' : ''}
      preview={<FileList table={table} job={job} />}
    >
      <Choice label="Save as" value={type} onChange={setPicked} options={Object.entries(LABEL)} />
      {type !== 'image/png' && (
        <Choice label="Quality" value={quality} onChange={setQuality} options={[[0.75, 'Good'], [0.9, 'High'], [1, 'Maximum']]} />
      )}
    </ToolPage>
  );
}
