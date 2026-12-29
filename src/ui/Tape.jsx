import { formatSize } from '../engine/names';

/** File size on a tape measure: full length before, cut length after. */
export default function Tape({ before, after }) {
  const ratio = Math.min(1, after / before);
  const change = Math.round((1 - after / before) * 100);
  let verdict = 'Same size';
  if (change > 0) verdict = `${change}% smaller`;
  if (change < 0) verdict = `${-change}% bigger`;
  return (
    <figure className="tape">
      <figcaption>
        <strong>{formatSize(after)}</strong>
        <span>{verdict}, was {formatSize(before)}</span>
      </figcaption>
      <div className="tape-track" aria-hidden="true">
        <div className="tape-strip" style={{ '--cut': Math.max(0.02, ratio) }} />
      </div>
    </figure>
  );
}
