import { useNavigate } from 'react-router-dom';
import DropZone from './DropZone';
import Icon from './Icon';
import Tape from './Tape';
import { putOnTable } from './table';

export default function ToolPage({
  title, intro, kind, single, table, job, children, preview, action, onRun, blocked, note,
}) {
  const { items, problems, add, clear } = table;
  const noun = kind === 'pdf' ? 'PDF' : 'image';
  const navigate = useNavigate();
  const carryOn = async () => {
    const { blob, name } = job.result;
    await putOnTable([new File([blob], name, { type: blob.type })]);
    navigate('/');
  };
  const addFiles = async (files) => {
    if (await add(files)) job.reset();
  };

  return (
    <>
      <header className="tool-head">
        <h1>{title}</h1>
        <p>{intro}</p>
      </header>

      <div className={`bench${items.length ? ' has-files' : ''}`}>
        <section className="table" aria-label="Your files">
          {items.length === 0 ? (
            <DropZone
              kind={kind}
              multiple={!single}
              onFiles={addFiles}
              title={single ? `Drop ${noun === 'PDF' ? 'a PDF' : 'an image'} here` : `Drop ${noun}s here`}
              hint="or click to choose from your device"
            />
          ) : (
            <>
              {preview}
              {!single && (
                <DropZone compact kind={kind} multiple onFiles={addFiles} title={`Add more ${noun}s`} />
              )}
            </>
          )}
        </section>

        {items.length > 0 && (
          <section className="ticket" aria-label="Options">
            <fieldset disabled={job.busy}>{children}</fieldset>
            <button type="button" className="btn btn-main" disabled={job.busy || Boolean(blocked)} onClick={onRun}>
              {job.busy ? 'Working…' : action}
            </button>
            {blocked && <p className="note">{blocked}</p>}
            {note && !blocked && <p className="note">{note}</p>}
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                job.reset();
                clear();
              }}
            >
              Clear the table
            </button>
          </section>
        )}
      </div>

      <div aria-live="polite" className="outcome">
        {problems.length > 0 && (
          <ul className="problem">{problems.map((text) => <li key={text}>{text}</li>)}</ul>
        )}
        {job.error && <p className="problem">{job.error}</p>}
        {job.busy && (
          <progress aria-label="Progress" max="1" value={job.progress > 0 ? job.progress : undefined} />
        )}
        {job.result && (
          <section className="result" aria-label="Result">
            <div>
              <h2>{job.result.title}</h2>
              {job.result.detail && <p>{job.result.detail}</p>}
              {job.result.before > 0 && <Tape before={job.result.before} after={job.result.blob.size} />}
            </div>
            <div className="result-actions">
              <a className="btn btn-main" href={job.result.url} download={job.result.name}>
                <Icon name="download" />
                Download {job.result.name.split('.').pop().toUpperCase()}
              </a>
              {/^image\/|pdf$/.test(job.result.blob.type) && !job.result.final && (
                <button type="button" className="btn btn-quiet" onClick={carryOn}>Use it in another tool</button>
              )}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
