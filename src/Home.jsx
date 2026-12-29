import { useState } from 'react';
import { Link } from 'react-router-dom';
import { TOOLS } from './tools/list';
import DropZone from './ui/DropZone';
import { filesOnTable, putOnTable } from './ui/table';
import { plural } from './tools/batch';

function ToolRow({ tool }) {
  return (
    <li>
      <Link to={tool.path}>
        <strong>{tool.name}</strong>
        <span>{tool.blurb}</span>
      </Link>
    </li>
  );
}

export default function Home() {
  const [dropped, setDropped] = useState(() => {
    const items = filesOnTable();
    return items.length ? { kind: items[0].kind, count: items.length, problems: [] } : null;
  });
  const fitting = dropped?.count
    ? TOOLS.filter((tool) => tool.kind === dropped.kind && (dropped.count === 1 || !tool.single))
    : [];

  return (
    <>
      <header className="home-head">
        <h1>Files, cut to fit.</h1>
        <p>
          Shrink, crop, convert and join images and PDFs. The work happens inside this tab:
          nothing is uploaded, and it keeps working with the internet off.
        </p>
      </header>

      <section className="table home-table" aria-label="Start with a file">
        {fitting.length > 0 ? (
          <div className="fitting">
            <h2>{plural(dropped.count, dropped.kind === 'pdf' ? 'PDF' : 'image')} on the table. What next?</h2>
            <ul>
              {fitting.map((tool) => <li key={tool.path}><Link className="btn btn-chalk" to={tool.path}>{tool.name}</Link></li>)}
            </ul>
            <DropZone compact kind="any" multiple onFiles={async (files) => setDropped(await putOnTable(files))} title="Use different files" />
          </div>
        ) : (
          <DropZone
            kind="any" multiple
            title="Drop a file on the table"
            hint="or click to choose. You will see the tools that fit it."
            onFiles={async (files) => setDropped(await putOnTable(files))}
          />
        )}
        <div className="edge-tape" aria-hidden="true" />
      </section>
      <div aria-live="polite">
        {dropped?.problems.length > 0 && (
          <ul className="problem">{dropped.problems.map((text) => <li key={text}>{text}</li>)}</ul>
        )}
      </div>

      <div className="racks">
        {[['image', 'Images'], ['pdf', 'PDFs']].map(([kind, label]) => (
          <section key={kind}>
            <h2>{label}</h2>
            <ul className="rack">
              {TOOLS.filter((tool) => tool.kind === kind).map((tool) => <ToolRow key={tool.path} tool={tool} />)}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
