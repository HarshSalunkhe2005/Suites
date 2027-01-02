import { useEffect, useRef, useState } from 'react';
import { renderPage } from '../engine/viewer';
import Icon from './Icon';

/** One page, drawn sharp, with whatever `children` puts on top of it. */
export default function PageStage({ pdf, sizes, index, onIndex, children }) {
  const holder = useRef(null);
  const [failed, setFailed] = useState(false);
  const size = sizes[index];

  useEffect(() => {
    if (!pdf) return undefined;
    let live = true;
    const wide = Math.min(1600, 900 * (window.devicePixelRatio || 1));
    renderPage(pdf, index + 1, { width: wide }).then((canvas) => {
      if (!live) return;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Page ${index + 1}`);
      holder.current.replaceChildren(canvas);
      setFailed(false);
    }, () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [pdf, index]);

  if (!size) return <p className="stage-wait">Opening the PDF…</p>;
  return (
    <div className="stage">
      {sizes.length > 1 && onIndex && (
        <div className="stage-nav file-actions">
          <button type="button" aria-label="Previous page" disabled={index === 0} onClick={() => onIndex(index - 1)}><Icon name="left" /></button>
          <span aria-live="polite">Page {index + 1} of {sizes.length}</span>
          <button type="button" aria-label="Next page" disabled={index === sizes.length - 1} onClick={() => onIndex(index + 1)}><Icon name="right" /></button>
        </div>
      )}
      <div className="stage-page" style={{ aspectRatio: `${size.w} / ${size.h}`, maxWidth: `min(100%, calc(74vh * ${size.w / size.h}))` }}>
        <div ref={holder} />
        {children}
      </div>
      {failed && <p>This page could not be drawn, but it can still be saved.</p>}
    </div>
  );
}
