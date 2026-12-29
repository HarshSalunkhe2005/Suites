import { useState } from 'react';
import { ReactCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { decode, run } from '../engine/client';
import { extensionFor } from '../engine/image';
import { baseName, safeName } from '../engine/names';
import Choice from '../ui/Choice';
import { useObjectUrl } from '../ui/useObjectUrl';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';

const RATIOS = [[0, 'Free'], [1, 'Square'], [4 / 5, '4:5'], [16 / 9, '16:9'], [35 / 45, 'Passport', '35 x 45 mm']];

function startCrop(aspect, size) {
  if (!aspect) return { unit: '%', x: 10, y: 10, width: 80, height: 80 };
  return centerCrop(makeAspectCrop({ unit: '%', width: 80 }, aspect, size.w, size.h), size.w, size.h);
}

function Cropper({ file, crop, aspect, onCrop, onSize }) {
  const url = useObjectUrl(file);
  return (
    <div className="crop-stage">
      {url && (
        <ReactCrop crop={crop} aspect={aspect || undefined} keepSelection minWidth={8} minHeight={8} onChange={(_, percent) => onCrop(percent)}>
          <img src={url} alt={`Crop area for ${file.name}`} onLoad={(e) => onSize({ w: e.target.naturalWidth, h: e.target.naturalHeight })} />
        </ReactCrop>
      )}
    </div>
  );
}

export default function CropImage() {
  const table = useTable('image', true);
  const job = useJob();
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [aspect, setAspect] = useState(0);
  const [area, setArea] = useState(startCrop(0));
  const file = table.items[0]?.file;
  const pixels = { w: Math.round((area.width / 100) * size.w), h: Math.round((area.height / 100) * size.h) };

  const pick = (next) => {
    job.reset();
    setAspect(next);
    setArea(startCrop(next, size));
  };

  const go = () => job.start(async () => {
    const type = ['image/png', 'image/webp'].includes(file.type) ? file.type : file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const bitmap = await decode(file);
    const options = {
      type,
      x: (area.x / 100) * bitmap.width,
      y: (area.y / 100) * bitmap.height,
      width: (area.width / 100) * bitmap.width,
      height: (area.height / 100) * bitmap.height,
    };
    const blob = await run('crop', { bitmap, options }, { transfer: [bitmap] });
    return {
      blob,
      name: `${safeName(baseName(file.name))}-cropped.${extensionFor(type)}`,
      title: `Cropped to ${pixels.w} x ${pixels.h} pixels`,
    };
  });

  return (
    <ToolPage
      title="Crop an image"
      intro="Drag the corners, or use the arrow keys. The cut is made at full resolution."
      kind="image" single table={table} job={job} onRun={go} action="Crop image"
      note={`${pixels.w} x ${pixels.h} pixels`}
      preview={file && (
        <Cropper
          key={table.items[0].key}
          file={file} crop={area} aspect={aspect}
          onCrop={(next) => {
            if (job.result) job.reset();
            setArea(next);
          }}
          onSize={(next) => {
            setSize(next);
            setArea(startCrop(aspect, next));
          }}
        />
      )}
    >
      <Choice label="Shape" value={aspect} onChange={pick} options={RATIOS} />
    </ToolPage>
  );
}
