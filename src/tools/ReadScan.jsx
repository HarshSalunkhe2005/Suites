import { useEffect, useRef, useState } from 'react';
import { ToolError } from '../engine/errors';
import { baseName, safeName } from '../engine/names';
import { renderPage } from '../engine/viewer';
import Choice from '../ui/Choice';
import Preview from '../ui/Preview';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { usePdf } from '../ui/usePdf';
import { plural } from './batch';
import { savePdf } from './saving';

const LANGUAGES = [['eng', 'English'], ['hin+eng', 'Hindi', 'and English'], ['mar+eng', 'Marathi', 'and English']];

const pageText = async (pdf, number) => {
  const { items } = await (await pdf.getPage(number)).getTextContent();
  return items.map((item) => item.str + (item.hasEOL ? '\n' : '')).join('');
};

export default function ReadScan() {
  const table = useTable('pdf', true);
  const job = useJob();
  const [language, setLanguage] = useState('eng');
  const [save, setSave] = useState('pdf');
  const file = table.items[0]?.file;
  const doc = usePdf(file);
  const reader = useRef(null);
  const stop = () => {
    reader.current?.terminate();
    reader.current = null;
  };
  useEffect(() => stop, []);
  const set = (setter) => (value) => {
    job.reset();
    setter(value);
  };

  const go = () => job.start(async (progress) => {
    const { readPage, startReader } = await import('../engine/ocr');
    const texts = [];
    const layers = [];
    const sure = [];
    try {
      for (let i = 0; i < doc.sizes.length; i++) {
        progress((i + 0.1) / doc.sizes.length);
        const already = await pageText(doc.pdf, i + 1);
        if (already.trim().length > 20) {
          texts.push(already);
          continue;
        }
        reader.current ??= await startReader(language.split('+')).catch(() => {
          throw new ToolError('The reading data could not be loaded. Connect to the internet once, then try again.');
        });
        const canvas = await renderPage(doc.pdf, i + 1, { scale: 300 / 72 });
        const read = await readPage(reader.current, canvas);
        canvas.width = 0;
        texts.push(read.text);
        if (read.text.trim()) {
          layers.push({ page: i, bytes: read.layer });
          sure.push(read.confidence);
        }
      }
    } finally {
      stop();
    }
    const detail = sure.length ? `The reader was ${Math.round(sure.reduce((a, b) => a + b, 0) / sure.length)}% sure of itself. Check names and numbers.` : '';
    if (save === 'txt') {
      if (!texts.some((text) => text.trim())) throw new ToolError('No words were found on these pages.');
      return { blob: new Blob([texts.join('\n\n')], { type: 'text/plain' }), name: `${safeName(baseName(file.name))}.txt`, title: 'Text read out', detail };
    }
    if (!layers.length) {
      throw new ToolError(texts.some((text) => text.trim()) ? 'Every page already has text you can select.' : 'No words were found on these pages.');
    }
    return savePdf(file, 'addTextLayers', { layers }, { suffix: 'searchable', title: `${plural(layers.length, 'page')} now searchable`, detail });
  });

  return (
    <ToolPage
      title="Read a scan"
      intro="Turns a scanned PDF into one you can search, select and copy from. It looks the same as before."
      kind="pdf" single table={table} job={job} onRun={go} action="Read the text" blocked={doc.blocked}
      note="A page takes a few seconds. The first time, about 7 MB of reading data is fetched from this site. Handwriting is not read well."
      preview={<Preview key={table.items[0]?.key} doc={doc} marks={[]} />}
    >
      <Choice label="Language on the page" value={language} onChange={set(setLanguage)} options={LANGUAGES} />
      <Choice label="Save as" value={save} onChange={set(setSave)} options={[['pdf', 'Searchable PDF'], ['txt', 'Plain text']]} />
    </ToolPage>
  );
}
