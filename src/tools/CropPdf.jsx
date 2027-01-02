import { useState } from 'react';
import { ReactCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import Choice from '../ui/Choice';
import PageStage from '../ui/PageStage';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { usePdf } from '../ui/usePdf';
import { plural } from './batch';
import { savePdf } from './saving';

const START = { unit: '%', x: 8, y: 8, width: 84, height: 84 };

export default function CropPdf() {
  const table = useTable('pdf', true);
  const job = useJob();
  const [area, setArea] = useState(START);
  const [index, setIndex] = useState(0);
  const [scope, setScope] = useState('all');
  const file = table.items[0]?.file;
  const doc = usePdf(file);
  const at = Math.min(index, Math.max(0, doc.sizes.length - 1));
  const pages = scope === 'all' ? doc.sizes.map((_, i) => i) : [at];

  const go = () => job.start(() => savePdf(file, 'cropPdf', {
    box: { x: area.x / 100, y: area.y / 100, w: area.width / 100, h: area.height / 100 }, pages,
  }, { suffix: 'cropped', title: `${plural(pages.length, 'page')} cropped` }));

  return (
    <ToolPage
      title="Crop a PDF"
      intro="Trim margins or cut down to one part of the page. Text stays sharp."
      kind="pdf" single table={table} job={job} onRun={go} action={`Crop ${plural(pages.length, 'page')}`}
      blocked={doc.blocked}
      note="Cropping hides what is outside the frame, it does not erase it. To remove something private, use Redact a PDF."
      preview={(
        <PageStage pdf={doc.pdf} sizes={doc.sizes} index={at} onIndex={(next) => { job.reset(); setIndex(next); }}>
          <ReactCrop
            className="stage-crop" crop={area} keepSelection minWidth={12} minHeight={12}
            onChange={(_, percent) => {
              if (job.result) job.reset();
              setArea(percent);
            }}
          >
            <div className="stage-fill" />
          </ReactCrop>
        </PageStage>
      )}
    >
      <Choice label="Crop" value={scope} onChange={(v) => { job.reset(); setScope(v); }} options={[['all', 'Every page'], ['one', 'Only this page']]} />
    </ToolPage>
  );
}
