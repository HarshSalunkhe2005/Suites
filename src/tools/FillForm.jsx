import { useEffect, useState } from 'react';
import PageStage from '../ui/PageStage';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { usePdf } from '../ui/usePdf';
import { savePdf } from './saving';

const TYPES = { Tx: 'text', Btn: 'button', Ch: 'choice' };

/** Every box in the form, with its place on the page as fractions. */
async function readBoxes(pdf) {
  const boxes = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const view = page.getViewport({ scale: 1 });
    for (const a of await page.getAnnotations()) {
      const type = TYPES[a.fieldType];
      if (!type || a.pushButton || a.hidden || !a.fieldName) continue;
      const [x1, y1] = view.convertToViewportPoint(a.rect[0], a.rect[1]);
      const [x2, y2] = view.convertToViewportPoint(a.rect[2], a.rect[3]);
      boxes.push({
        id: a.id, name: a.fieldName, label: a.alternativeText || a.fieldName, page: i - 1, readOnly: a.readOnly,
        kind: type !== 'button' ? type : a.radioButton ? 'radio' : 'check',
        option: a.buttonValue ?? a.exportValue, options: a.options ?? [], multiline: a.multiLine, maxLength: a.maxLen || undefined,
        value: type === 'button' ? a.fieldValue : Array.isArray(a.fieldValue) ? a.fieldValue[0] ?? '' : a.fieldValue ?? '',
        place: {
          left: `${(Math.min(x1, x2) / view.width) * 100}%`, top: `${(Math.min(y1, y2) / view.height) * 100}%`,
          width: `${(Math.abs(x2 - x1) / view.width) * 100}%`, height: `${(Math.abs(y2 - y1) / view.height) * 100}%`,
        },
        letter: Math.min(Math.abs(y2 - y1) * 0.62, a.multiLine ? 12 : 16) / view.width,
      });
    }
  }
  return boxes;
}

function Box({ box, value, onChange }) {
  const shared = { 'aria-label': box.label, title: box.label, disabled: box.readOnly, style: { ...box.place, fontSize: `${box.letter * 100}cqw` } };
  const now = value ?? box.value;
  if (box.kind === 'check') {
    return <input {...shared} type="checkbox" checked={typeof now === 'boolean' ? now : Boolean(now) && now !== 'Off'} onChange={(e) => onChange(e.target.checked)} />;
  }
  if (box.kind === 'radio') {
    return <input {...shared} type="radio" name={box.name} aria-label={`${box.label}: ${box.option}`} checked={now === box.option} onChange={() => onChange(box.option)} />;
  }
  if (box.kind === 'choice') {
    return (
      <select {...shared} value={now} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose</option>
        {box.options.map((o) => <option key={o.exportValue} value={o.exportValue}>{o.displayValue}</option>)}
      </select>
    );
  }
  const Tag = box.multiline ? 'textarea' : 'input';
  return <Tag {...shared} maxLength={box.maxLength} value={now} onChange={(e) => onChange(e.target.value)} />;
}

export default function FillForm() {
  const table = useTable('pdf', true);
  const job = useJob();
  const file = table.items[0]?.file;
  const doc = usePdf(file);
  const [form, setForm] = useState({ pdf: null, boxes: [], values: {}, index: 0, error: '' });
  const [lock, setLock] = useState(false);

  useEffect(() => {
    if (!doc.pdf) return undefined;
    let live = true;
    const show = (boxes, error = '') => live && setForm({ pdf: doc.pdf, boxes, values: {}, index: boxes[0]?.page ?? 0, error });
    readBoxes(doc.pdf).then(show, () => show([], 'The boxes in this form could not be read.'));
    return () => {
      live = false;
    };
  }, [doc.pdf]);
  const ready = doc.pdf && form.pdf === doc.pdf;
  const { boxes, values, index } = ready ? form : { boxes: [], values: {}, index: 0 };
  const fields = new Set(boxes.map((box) => box.name)).size;

  const go = () => job.start(() => savePdf(file, 'fillForm', { values, lock }, {
    suffix: 'filled', title: 'Form filled in', detail: lock ? 'The answers are now part of the page.' : 'The boxes can still be changed later.',
  }));

  return (
    <ToolPage
      title="Fill in a PDF form"
      intro="Type straight into the boxes on the page."
      kind="pdf" single table={table} job={job} onRun={go} action="Save filled form"
      blocked={doc.blocked || (!ready ? 'Looking for boxes…' : form.error || (boxes.length ? '' : 'This PDF has no form boxes. Use Edit a PDF to write on it.'))}
      preview={(
        <PageStage pdf={doc.pdf} sizes={doc.sizes} index={index} onIndex={(next) => setForm((f) => ({ ...f, index: next }))}>
          <div className="form-boxes">
            {boxes.filter((box) => box.page === index).map((box) => (
              <Box
                key={box.id} box={box} value={values[box.name]}
                onChange={(value) => {
                  if (job.result) job.reset();
                  setForm((f) => ({ ...f, values: { ...f.values, [box.name]: value } }));
                }}
              />
            ))}
          </div>
        </PageStage>
      )}
    >
      {ready && boxes.length > 0 && (
        <>
          <p className="field-label">{fields} {fields === 1 ? 'box' : 'boxes'} found</p>
          <label className="tick">
            <input type="checkbox" checked={lock} onChange={(e) => { job.reset(); setLock(e.target.checked); }} />
            Lock the answers so nobody can change them
          </label>
        </>
      )}
    </ToolPage>
  );
}
