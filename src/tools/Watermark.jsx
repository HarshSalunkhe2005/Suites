import { useState } from 'react';
import { userMessage } from '../engine/errors';
import { watermarkMarks } from '../engine/marks';
import Choice from '../ui/Choice';
import DropZone from '../ui/DropZone';
import Preview from '../ui/Preview';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { usePdf } from '../ui/usePdf';
import { pictureBytes, usePictures } from '../ui/usePictures';
import { plural } from './batch';
import { savePdf } from './saving';

export default function Watermark() {
  const table = useTable('pdf', true);
  const job = useJob();
  const { pictures, add } = usePictures();
  const [kind, setKind] = useState('text');
  const [text, setText] = useState('DRAFT');
  const [picture, setPicture] = useState(null);
  const [problem, setProblem] = useState('');
  const [look, setLook] = useState({ layout: 'center', scale: 0.7, opacity: 0.2, angle: -45, color: '#555b66' });
  const file = table.items[0]?.file;
  const doc = usePdf(file);

  const content = kind === 'picture' ? picture && { picture: picture.key, ratio: picture.ratio } : text.trim() && { text: text.trim(), color: look.color };
  const marks = content ? watermarkMarks(doc.sizes, content, { ...look, scale: look.layout === 'tiled' ? look.scale / 2.5 : look.scale }) : [];
  const change = (setter) => (value) => {
    job.reset();
    setter(value);
  };
  const set = (name) => change((value) => setLook((old) => ({ ...old, [name]: value })));

  const go = () => job.start(async (onProgress) => savePdf(file, 'stampPdf', { marks, pictures: await pictureBytes(pictures, marks) }, {
    suffix: 'watermarked', title: `Watermark on ${plural(doc.sizes.length, 'page')}`, onProgress,
  }));

  return (
    <ToolPage
      title="Add a watermark"
      intro="Words or a logo across every page, as faint or as bold as you like."
      kind="pdf" single table={table} job={job} onRun={go} action="Add watermark"
      blocked={doc.blocked || (content ? '' : kind === 'picture' ? 'Choose a picture first.' : 'Write the words first.')}
      preview={<Preview key={table.items[0]?.key} doc={doc} marks={marks} pictures={pictures} />}
    >
      <Choice label="Use" value={kind} onChange={change(setKind)} options={[['text', 'Words'], ['picture', 'A picture']]} />
      {kind === 'text' ? (
        <>
          <label className="field">
            <span className="field-label">Words</span>
            <input type="text" maxLength={80} value={text} onChange={(e) => change(setText)(e.target.value)} />
          </label>
          <Choice label="Colour" value={look.color} onChange={set('color')} options={[['#555b66', 'Grey'], ['#c4161c', 'Red'], ['#1c3f94', 'Blue']]} />
        </>
      ) : (
        <DropZone
          light compact kind="image" title={picture ? 'Use a different picture' : 'Choose a picture'}
          onFiles={async ([chosen]) => {
            try {
              change(setPicture)(await add(chosen));
              setProblem('');
            } catch (error) {
              setProblem(userMessage(error));
            }
          }}
        />
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <Choice label="Layout" value={look.layout} onChange={set('layout')} options={[['center', 'Once'], ['tiled', 'Repeated']]} />
      <Choice label="Size" value={look.scale} onChange={set('scale')} options={[[0.4, 'Small'], [0.7, 'Medium'], [1, 'Large']]} />
      <Choice label="Strength" value={look.opacity} onChange={set('opacity')} options={[[0.1, 'Faint'], [0.2, 'Light'], [0.45, 'Strong']]} />
      <Choice label="Angle" value={look.angle} onChange={set('angle')} options={[[0, 'Straight'], [-45, 'Slanted']]} />
    </ToolPage>
  );
}
