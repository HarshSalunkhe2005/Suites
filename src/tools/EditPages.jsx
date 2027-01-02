import { useEffect, useState } from 'react';
import { readBytes, run } from '../engine/client';
import { userMessage } from '../engine/errors';
import { baseName, safeName } from '../engine/names';
import { canvasBlob, openPdf, renderPage } from '../engine/viewer';
import Icon from '../ui/Icon';
import ToolPage from '../ui/ToolPage';
import { useTable } from '../ui/table';
import { useJob } from '../ui/useJob';
import { plural } from './batch';

/** Page thumbnails, filled in as they are drawn. */
function usePages(file) {
  const [state, setState] = useState({ file: null, pages: [], thumbs: [], error: '' });
  useEffect(() => {
    if (!file) return undefined;
    let live = true;
    let close = () => {};
    const urls = [];
    (async () => {
      try {
        const opened = await openPdf(file);
        close = opened.close;
        if (!live) return close();
        const count = opened.pdf.numPages;
        setState({
          file,
          pages: Array.from({ length: count }, (_, index) => ({ index, rotate: 0, keep: true })),
          thumbs: [],
          error: '',
        });
        for (let i = 0; i < count && live; i++) {
          const blob = await canvasBlob(await renderPage(opened.pdf, i + 1, { width: 220 }), 'image/jpeg', 0.8);
          if (!live) return undefined;
          const url = URL.createObjectURL(blob);
          urls.push(url);
          setState((s) => ({ ...s, thumbs: [...s.thumbs, url] }));
        }
      } catch (error) {
        if (live) setState({ file, pages: [], thumbs: [], error: userMessage(error) });
      }
      return undefined;
    })();
    return () => {
      live = false;
      close();
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [file]);
  const setPages = (change) => setState((s) => ({ ...s, pages: change(s.pages) }));
  return state.file === file ? { ...state, setPages } : { pages: [], thumbs: [], error: '', setPages };
}

export default function EditPages() {
  const table = useTable('pdf', true);
  const job = useJob();
  const file = table.items[0]?.file;
  const { pages, thumbs, error, setPages } = usePages(file);
  const kept = pages.filter((page) => page.keep);

  const edit = (change) => {
    job.reset();
    setPages(change);
  };
  const patch = (index, fields) => edit((list) => list.map((p) => (p.index === index ? { ...p, ...fields } : p)));
  const move = (from, to) => edit((list) => {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });

  const go = () => job.start(async () => {
    const input = await readBytes(file);
    const { bytes, pages: count } = await run('rebuildPdf', { bytes: input, pages: kept }, { transfer: [input.buffer] });
    return {
      blob: new Blob([bytes], { type: 'application/pdf' }),
      name: `${safeName(baseName(file.name))}-edited.pdf`,
      title: `New PDF with ${plural(count, 'page')}`,
      detail: 'Your original file is unchanged.',
    };
  });

  return (
    <ToolPage
      title="Organise PDF pages"
      intro="Untick pages to leave them out. Rotate or move the rest."
      kind="pdf" single table={table} job={job} onRun={go}
      action={`Save ${plural(kept.length, 'page')}`}
      blocked={error || (pages.length === 0 ? 'Opening the PDF…' : kept.length === 0 ? 'Keep at least one page.' : '')}
      preview={(
        <ol className="pages">
          {pages.map((page, i) => (
            <li key={page.index} className={page.keep ? '' : 'is-out'}>
              <label>
                <span className="sheet">
                  {thumbs[page.index] && <img src={thumbs[page.index]} alt="" style={{ rotate: `${page.rotate}deg` }} />}
                </span>
                <span className="sheet-label">
                  <input type="checkbox" checked={page.keep} onChange={(e) => patch(page.index, { keep: e.target.checked })} />
                  Page {page.index + 1}
                </span>
              </label>
              <span className="file-actions">
                <button type="button" aria-label={`Move page ${page.index + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)}><Icon name="left" /></button>
                <button type="button" aria-label={`Rotate page ${page.index + 1}`} onClick={() => patch(page.index, { rotate: (page.rotate + 90) % 360 })}><Icon name="rotate" /></button>
                <button type="button" aria-label={`Move page ${page.index + 1} later`} disabled={i === pages.length - 1} onClick={() => move(i, i + 1)}><Icon name="right" /></button>
              </span>
            </li>
          ))}
        </ol>
      )}
    >
      <div className="field">
        <span className="field-label">{kept.length} of {plural(pages.length, 'page')} kept</span>
        <div className="row">
          <button type="button" className="btn btn-plain" onClick={() => edit((list) => list.map((p) => ({ ...p, keep: true })))}>Keep all</button>
          <button type="button" className="btn btn-plain" onClick={() => edit((list) => list.map((p) => ({ ...p, keep: false })))}>Keep none</button>
        </div>
      </div>
    </ToolPage>
  );
}
