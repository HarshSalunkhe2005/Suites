import { useState } from 'react';
import { userMessage } from '../engine/errors';
import { textMark } from '../engine/marks';
import Choice from '../ui/Choice';
import DropZone from '../ui/DropZone';
import Icon from '../ui/Icon';
import MarkEditor from '../ui/MarkEditor';
import SignaturePad from '../ui/SignaturePad';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { useMarks } from '../ui/useMarks';
import { usePdf } from '../ui/usePdf';
import { pictureBytes, usePictures } from '../ui/usePictures';
import { savePdf } from './saving';

const COLORS = [['#1b1d21', 'Black'], ['#1c3f94', 'Blue'], ['#c4161c', 'Red']];
const today = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** sign: the same editor, opened with the signature pad first. */
export default function EditPdf({ sign = false }) {
  const table = useTable('pdf', true);
  const job = useJob();
  const item = table.items[0];
  const doc = usePdf(item?.file);
  const editor = useMarks(item?.key, doc.sizes, () => job.result && job.reset());
  const { pictures, add: addPicture } = usePictures();
  const [pen, setPen] = useState(false);
  const [color, setColor] = useState('#1b1d21');
  const [problem, setProblem] = useState('');
  const { current, marks } = editor;
  const page = doc.sizes[editor.index];

  const addText = (text) => editor.add(textMark({ text, size: 16, color }));
  const place = async (file, label, share) => {
    try {
      const { key, ratio } = await addPicture(file);
      const w = Math.min(page.w * share, page.h * share * ratio);
      editor.add({ type: 'image', label, picture: key, w, h: w / ratio });
      setProblem('');
    } catch (error) {
      setProblem(userMessage(error));
    }
  };
  const recolor = (next) => {
    setColor(next);
    if (current && 'color' in current) {
      editor.snapshot();
      editor.replace({ ...current, color: next });
    }
  };

  const go = () => job.start(async (onProgress) => {
    const all = marks.flatMap((mark) => (mark.all ? doc.sizes.map((_, i) => ({ ...mark, page: i })) : [mark]))
      .filter((mark) => mark.type !== 'text' || mark.text.trim());
    return savePdf(item.file, 'stampPdf', { marks: all, pictures: await pictureBytes(pictures, all) }, {
      suffix: sign ? 'signed' : 'edited', title: sign ? 'Signed PDF ready' : 'Edited PDF ready', onProgress,
    });
  });

  return (
    <ToolPage
      title={sign ? 'Sign a PDF' : 'Edit a PDF'}
      intro={sign
        ? 'Draw, type or photograph your signature, then drag it into place.'
        : 'Add text, highlights, pictures and drawings. Drag to move, pull the corner to resize.'}
      kind="pdf" single table={table} job={job} onRun={go} action={sign ? 'Save signed PDF' : 'Save PDF'}
      blocked={doc.blocked || (marks.length ? '' : sign ? 'Place your signature first.' : 'Add something to the page first.')}
      note={sign ? 'This puts a picture of your signature on the page. It is not a certificate-based digital signature.' : ''}
      preview={(
        <MarkEditor
          doc={doc} editor={editor} pictures={pictures} draw={pen ? 'pen' : ''}
          onDrawn={(drawn) => editor.add({ type: 'path', label: 'Drawing', color, stroke: 2.5, ...drawn })}
        />
      )}
    >
      {page && (
        <>
          {sign && <SignaturePad onDone={(file) => place(file, 'Signature', 0.3)} />}
          <div className="field">
            <span className="field-label">{sign ? 'Also add' : 'Add'}</span>
            <div className="adders">
              <button type="button" className="btn btn-plain" onClick={() => addText('Your text')}>Text</button>
              <button type="button" className="btn btn-plain" onClick={() => addText(today())}>Date</button>
              {!sign && (
                <>
                  <button type="button" className="btn btn-plain" onClick={() => editor.add({ type: 'rect', label: 'Highlight', w: page.w * 0.4, h: 18, fill: '#ffe14d', blend: true })}>Highlight</button>
                  <button type="button" className="btn btn-plain" onClick={() => editor.add({ type: 'rect', label: 'Box', w: page.w * 0.3, h: page.w * 0.15, color, stroke: 2 })}>Box</button>
                  <button type="button" className="btn btn-plain" onClick={() => editor.add({ type: 'path', label: 'Tick', color, stroke: 2.5, w: 16, h: 14, strokes: [[[0, 0.55], [0.35, 1], [1, 0]]] })}>Tick</button>
                  <button type="button" className={`btn btn-plain${pen ? ' is-on' : ''}`} aria-pressed={pen} onClick={() => setPen(!pen)}>Draw</button>
                </>
              )}
            </div>
            {!sign && <DropZone light compact kind="image" title="Add a picture" onFiles={([file]) => place(file, 'Picture', 0.4)} />}
          </div>
          <Choice label={sign ? 'Text colour' : 'Colour'} value={current?.color ?? color} onChange={recolor} options={COLORS} />
        </>
      )}
      {current?.type === 'text' && (
        <label className="field">
          <span className="field-label">Text</span>
          <textarea
            rows={3} maxLength={2000} value={current.text}
            onFocus={(e) => { editor.snapshot(); if (current.text === 'Your text') e.target.select(); }}
            onChange={(e) => editor.replace(textMark({ ...current, text: e.target.value }))}
          />
        </label>
      )}
      {current && doc.sizes.length > 1 && (
        <label className="tick">
          <input type="checkbox" checked={Boolean(current.all)} onChange={(e) => { editor.snapshot(); editor.replace({ ...current, all: e.target.checked, page: editor.index }); }} />
          Put this on every page
        </label>
      )}
      {(current || editor.past.length > 0) && (
        <div className="row">
          <button type="button" className="btn btn-plain" disabled={!editor.past.length} onClick={editor.undo}><Icon name="undo" /> Undo</button>
          <button type="button" className="btn btn-plain" disabled={!current} onClick={() => editor.remove(current.id)}>Remove</button>
        </div>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </ToolPage>
  );
}
