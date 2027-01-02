import { useState } from 'react';
import { makeDocx } from '../engine/docx';
import { ToolError } from '../engine/errors';
import { bodySize, toBlocks, toMarkdown, toText } from '../engine/extract';
import { baseName, safeName } from '../engine/names';
import { readLines } from '../engine/readpdf';
import { openPdf } from '../engine/viewer';
import Choice from '../ui/Choice';
import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural } from './batch';

const FORMATS = {
  docx: { label: 'Word', make: makeDocx, type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  md: { label: 'Markdown', make: toMarkdown, type: 'text/markdown' },
  txt: { label: 'Text', make: toText, type: 'text/plain' },
};

export default function PdfToWord() {
  const table = useTable('pdf', true);
  const job = useJob();
  const [format, setFormat] = useState('docx');
  const file = table.items[0]?.file;

  const go = () => job.start(async (progress) => {
    const { pdf, close } = await openPdf(file);
    try {
      const pages = await readLines(pdf, progress);
      const body = bodySize(pages);
      const blocks = pages.flatMap((lines) => toBlocks(lines, body));
      if (!blocks.length) throw new ToolError('There is no text in this PDF, only pictures. Use Read a scan first.');
      const { make, type } = FORMATS[format];
      return {
        blob: new Blob([make(blocks)], { type }),
        name: `${safeName(baseName(file.name))}.${format}`,
        title: `${plural(pages.length, 'page')} of text taken out`,
      };
    } finally {
      close();
    }
  });

  return (
    <ToolPage
      title="PDF to Word"
      intro="Takes out the words, headings, lists and simple tables so you can edit them."
      kind="pdf" single table={table} job={job} onRun={go} action={`Save as ${FORMATS[format].label}`}
      note="Pictures, columns and exact positions are not carried over."
      preview={<FileList table={table} job={job} />}
    >
      <Choice label="Save as" value={format} onChange={(v) => { job.reset(); setFormat(v); }} options={Object.entries(FORMATS).map(([key, f]) => [key, f.label, `.${key}`])} />
    </ToolPage>
  );
}
