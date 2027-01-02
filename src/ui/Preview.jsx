import { useState } from 'react';
import MarkShape from './MarkShape';
import PageStage from './PageStage';

/** Look, do not touch: the page with its marks as they will be saved. */
export default function Preview({ doc, marks, pictures }) {
  const [index, setIndex] = useState(0);
  const size = doc.sizes[index];
  return (
    <PageStage pdf={doc.pdf} sizes={doc.sizes} index={index} onIndex={setIndex}>
      {size && (
        <svg className="stage-marks" viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden="true">
          {marks.filter((mark) => mark.page === index).map((mark, i) => (
            <g key={i} transform={`rotate(${mark.angle ?? 0} ${mark.x + mark.w / 2} ${mark.y + mark.h / 2})`}>
              <MarkShape mark={mark} pictures={pictures} />
            </g>
          ))}
        </svg>
      )}
    </PageStage>
  );
}
