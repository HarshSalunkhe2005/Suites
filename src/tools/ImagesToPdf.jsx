import { useState } from 'react';
import { isJpeg, jpegChannels, jpegOrientation } from '../engine/bytes';
import { decode, readBytes, run } from '../engine/client';
import { baseName, safeName } from '../engine/names';
import Choice from '../ui/Choice';
import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural } from './batch';

/** Upright JPEG or PNG bytes. One photo is decoded at a time, to save memory. */
async function prepare(file) {
  const bytes = await readBytes(file);
  if (isJpeg(bytes) && jpegOrientation(bytes) === 1 && [1, 3].includes(jpegChannels(bytes))) return bytes;
  // JPG cannot hold transparency, so PNG and drawings stay lossless.
  const type = isJpeg(bytes) || file.type === 'image/webp' ? 'image/jpeg' : 'image/png';
  const bitmap = await decode(file);
  return readBytes(await run('encode', { bitmap, options: { type, quality: 0.92 } }, { transfer: [bitmap] }));
}

export default function ImagesToPdf() {
  const table = useTable('image');
  const job = useJob();
  const [a4, setA4] = useState(false);
  const [name, setName] = useState('');

  const go = () => job.start(async (progress) => {
    const images = [];
    for (const [i, { file }] of table.items.entries()) {
      progress((i / table.items.length) * 0.5);
      images.push(await prepare(file));
    }
    const { bytes, pages } = await run('imagesToPdf', { images, options: { a4 } }, {
      transfer: images.map((image) => image.buffer),
      onProgress: (p) => progress(0.5 + p * 0.5),
    });
    return {
      blob: new Blob([bytes], { type: 'application/pdf' }),
      name: `${safeName(name || baseName(table.items[0].file.name))}.pdf`,
      title: `PDF with ${plural(pages, 'page')}`,
    };
  });

  return (
    <ToolPage
      title="Images to PDF"
      intro="One page per image, in the order you set."
      kind="image" table={table} job={job} onRun={go} action="Make the PDF"
      preview={<FileList table={table} job={job} ordered />}
    >
      <Choice label="Page size" value={a4} onChange={setA4} options={[[false, 'Match image'], [true, 'A4', 'With a margin, for printing']]} />
      <label className="field">
        <span className="field-label">File name (optional)</span>
        <input type="text" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
    </ToolPage>
  );
}
