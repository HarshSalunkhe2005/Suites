import { useState } from 'react';
import Choice from '../ui/Choice';
import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural, processImages } from './batch';

export default function CompressImage() {
  const table = useTable('image');
  const job = useJob();
  const [mode, setMode] = useState('quality');
  const [type, setType] = useState('image/jpeg');
  const [quality, setQuality] = useState(0.75);
  const [scale, setScale] = useState(1);
  const [targetKB, setTargetKB] = useState('500');
  const target = Number(targetKB);
  const badTarget = mode === 'size' && !(target >= 5 && target <= 50000);

  const go = () => job.start((progress) => processImages(table.items, {
    suffix: 'small',
    title: (n) => `${plural(n, 'image')} cut down`,
    jobFor: () => (mode === 'size'
      ? { job: 'encodeToSize', options: { type, targetBytes: target * 1024 } }
      : { job: 'encode', options: { type, quality, scale } }),
  }, progress));

  return (
    <ToolPage
      title="Compress images"
      intro="Make photos small enough to email or upload."
      kind="image" table={table} job={job} onRun={go}
      action={`Compress ${plural(table.items.length, 'image')}`}
      blocked={badTarget ? 'Enter a size from 5 to 50000 KB.' : ''}
      note={type === 'image/png' ? 'PNG keeps every pixel, so only fewer pixels make it smaller.' : 'Location and camera details are removed from the new file.'}
      preview={<FileList table={table} job={job} />}
    >
      <Choice label="Cut by" value={mode} onChange={setMode} options={[['quality', 'Quality'], ['size', 'Exact size']]} />
      {mode === 'quality' ? (
        <>
          {type !== 'image/png' && <Choice label="Quality" value={quality} onChange={setQuality} options={[[0.5, 'Low'], [0.75, 'Good'], [0.9, 'High']]} />}
          <Choice label="Dimensions" value={scale} onChange={setScale} options={[[1, 'Keep'], [0.75, '75%'], [0.5, '50%'], [0.25, '25%']]} />
        </>
      ) : (
        <label className="field">
          <span className="field-label">Largest size for each, in KB</span>
          <input type="number" inputMode="numeric" min="5" max="50000" value={targetKB} onChange={(e) => setTargetKB(e.target.value)} />
        </label>
      )}
      <Choice label="Save as" value={type} onChange={setType} options={[['image/jpeg', 'JPG', 'Opens anywhere'], ['image/webp', 'WebP', 'Smallest'], ['image/png', 'PNG', 'No loss']]} />
    </ToolPage>
  );
}
