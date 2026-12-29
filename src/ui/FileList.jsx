import { formatSize } from '../engine/names';
import Icon from './Icon';
import Thumb from './Thumb';

export default function FileList({ table, job, ordered }) {
  const { items, change } = table;
  const update = (next) => {
    job.reset();
    change(next);
  };
  const move = (from, to) => {
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    update(next);
  };

  return (
    <ol className="files">
      {items.map(({ key, file, kind }, i) => (
        <li key={key}>
          {kind === 'image' ? <Thumb file={file} /> : <span className="thumb is-pdf">PDF</span>}
          <span className="file-name" title={file.name}>
            {file.name}
            <small>{formatSize(file.size)}</small>
          </span>
          <span className="file-actions">
            {ordered && items.length > 1 && (
              <>
                <button type="button" aria-label={`Move ${file.name} up`} disabled={i === 0 || job.busy} onClick={() => move(i, i - 1)}>
                  <Icon name="up" />
                </button>
                <button type="button" aria-label={`Move ${file.name} down`} disabled={i === items.length - 1 || job.busy} onClick={() => move(i, i + 1)}>
                  <Icon name="down" />
                </button>
              </>
            )}
            <button type="button" aria-label={`Remove ${file.name}`} disabled={job.busy} onClick={() => update(items.filter((item) => item.key !== key))}>
              <Icon name="close" />
            </button>
          </span>
        </li>
      ))}
    </ol>
  );
}
