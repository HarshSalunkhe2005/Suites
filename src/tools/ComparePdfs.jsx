import { useState } from 'react';
import { compareText } from '../engine/compare';
import { ToolError } from '../engine/errors';
import { bodySize, toBlocks, toText } from '../engine/extract';
import { readLines } from '../engine/readpdf';
import { openPdf } from '../engine/viewer';
import FileList from '../ui/FileList';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural } from './batch';

async function textOf(file, progress) {
  const { pdf, close } = await openPdf(file);
  try {
    const pages = await readLines(pdf, progress);
    const text = toText(pages.flatMap((lines) => toBlocks(lines, bodySize(pages))));
    if (!text) throw new ToolError(`${file.name} has no text, only pictures. Use Read a scan on it first.`);
    return text;
  } finally {
    close();
  }
}

export default function ComparePdfs() {
  const table = useTable('pdf');
  const job = useJob();
  const [found, setFound] = useState(null);
  const count = table.items.length;
  const [older, newer] = table.items.map((item) => item.file);

  const go = () => job.start(async (progress) => {
    const before = await textOf(older, (p) => progress(p * 0.45));
    const after = await textOf(newer, (p) => progress(0.45 + p * 0.45));
    const result = compareText(before, after);
    setFound(result);
    const same = !result.added && !result.removed;
    const report = result.parts.map((p) => (p.added ? `[+${p.value}+]` : p.removed ? `[-${p.value}-]` : p.value)).join('');
    return {
      blob: new Blob([`Old: ${older.name}\nNew: ${newer.name}\n[-removed-] [+added+]\n\n${report}`], { type: 'text/plain' }),
      name: 'comparison.txt',
      title: same ? 'The words are identical' : `${plural(result.added, 'word')} added, ${result.removed} removed`,
      detail: 'Only text is compared, not pictures or layout.',
    };
  });

  return (
    <>
      <ToolPage
        title="Compare two PDFs"
        intro="See which words changed between two versions. Put the older one first."
        kind="pdf" table={table} job={job} onRun={go} action="Compare"
        blocked={count === 2 ? '' : count < 2 ? 'Add the second PDF.' : 'Keep only two PDFs on the table.'}
        preview={<FileList table={table} job={job} ordered />}
      />
      {job.result && found && (found.added > 0 || found.removed > 0) && (
        <section className="changes" aria-label="Changes">
          <p className="note"><del>Removed</del> <ins>Added</ins></p>
          <p className="changes-text">
            {found.parts.map((part, i) => {
              const Tag = part.added ? 'ins' : part.removed ? 'del' : 'span';
              return <Tag key={i}>{part.value}</Tag>;
            })}
          </p>
        </section>
      )}
    </>
  );
}
