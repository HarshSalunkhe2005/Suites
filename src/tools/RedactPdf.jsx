import Icon from '../ui/Icon';
import MarkEditor from '../ui/MarkEditor';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { useMarks } from '../ui/useMarks';
import { usePdf } from '../ui/usePdf';
import { canvasBlob, renderPage } from '../engine/viewer';
import { plural } from './batch';
import { savePdf } from './saving';

const SCALE = 200 / 72;

export default function RedactPdf() {
  const table = useTable('pdf', true);
  const job = useJob();
  const item = table.items[0];
  const doc = usePdf(item?.file);
  const editor = useMarks(item?.key, doc.sizes, () => job.result && job.reset());
  const { marks, current } = editor;
  const page = doc.sizes[editor.index];
  const cover = (box) => editor.add({ type: 'rect', label: 'Black box', fill: '#000000', ...box });

  const go = () => job.start(async (progress) => {
    const pictures = [];
    const pages = [...new Set(marks.map((mark) => mark.page))];
    for (const [i, index] of pages.entries()) {
      progress(i / pages.length);
      const { w, h } = doc.sizes[index];
      const canvas = await renderPage(doc.pdf, index + 1, { scale: SCALE });
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000';
      const [sx, sy] = [canvas.width / w, canvas.height / h];
      for (const mark of marks) {
        // Rounded outwards, so no sliver of a letter is left at the edge.
        if (mark.page !== index) continue;
        const [left, top] = [Math.floor(mark.x * sx), Math.floor(mark.y * sy)];
        ctx.fillRect(left, top, Math.ceil((mark.x + mark.w) * sx) - left, Math.ceil((mark.y + mark.h) * sy) - top);
      }
      const blob = await canvasBlob(canvas, 'image/jpeg', 0.9);
      pictures.push({ page: index, w, h, bytes: new Uint8Array(await blob.arrayBuffer()) });
    }
    return savePdf(item.file, 'replacePages', { pictures }, {
      suffix: 'redacted',
      title: `${plural(marks.length, 'part')} removed for good`,
      detail: `${plural(pages.length, 'page')} turned into a picture, so the text underneath is gone.`,
    });
  });

  return (
    <ToolPage
      title="Redact a PDF"
      intro="Drag over anything private. It is cut out of the file, not just covered up."
      kind="pdf" single table={table} job={job} onRun={go} action="Redact PDF"
      blocked={doc.blocked || (marks.length ? '' : 'Drag a box over what should go.')}
      note="Pages with a black box become pictures, so their text can no longer be selected. Check the result before you share it."
      preview={<MarkEditor doc={doc} editor={editor} pictures={{}} draw="box" onDrawn={cover} />}
    >
      <div className="field">
        <span className="field-label">{plural(marks.length, 'box').replace('boxs', 'boxes')} in all</span>
        <div className="row">
          <button type="button" className="btn btn-plain" disabled={!page} onClick={() => cover({ w: page.w * 0.4, h: 24 })}>Add a box</button>
          <button type="button" className="btn btn-plain" disabled={!editor.past.length} onClick={editor.undo}><Icon name="undo" /> Undo</button>
        </div>
      </div>
      {current && (
        <button type="button" className="btn btn-plain" onClick={() => editor.remove(current.id)}>Remove the chosen box</button>
      )}
    </ToolPage>
  );
}
