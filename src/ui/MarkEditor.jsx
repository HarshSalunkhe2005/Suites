import { useRef, useState } from 'react';
import MarkShape from './MarkShape';
import PageStage from './PageStage';

const clamp = (n, low, high) => Math.min(Math.max(n, low), high);
const describe = (mark) => (mark.type === 'text' ? `Text: ${mark.text}` : mark.label);

/** Resize from the bottom right corner. Text and pictures keep their shape. */
function resized(mark, w, h) {
  if (mark.type === 'text' || mark.type === 'image') {
    const by = Math.max(w / mark.w, 8 / Math.min(mark.w, mark.h));
    return { ...mark, w: mark.w * by, h: mark.h * by, ...(mark.size && { size: mark.size * by }) };
  }
  return { ...mark, w: Math.max(6, w), h: Math.max(6, h) };
}

/**
 * A page you can put marks on: drag to move, drag the corner to resize, arrow
 * keys to nudge, Delete to remove. draw: '' | 'pen' | 'box'.
 */
export default function MarkEditor({ doc, editor, pictures, draw, onDrawn }) {
  const { marks, index, setIndex, selected, select, replace, snapshot, remove } = editor;
  const svg = useRef(null);
  const drag = useRef(null);
  const [trail, setTrail] = useState(null);
  const size = doc.sizes[index];

  const point = (e) => {
    const box = svg.current.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * size.w, ((e.clientY - box.top) / box.height) * size.h];
  };
  const begin = (e, mark, how) => {
    if (draw || e.button > 0) return;
    e.stopPropagation();
    svg.current.setPointerCapture(e.pointerId);
    select(mark.id);
    drag.current = { how, mark, from: point(e), moved: false };
  };
  const down = (e) => {
    if (e.button > 0) return;
    if (!draw) return select(null);
    e.preventDefault();
    svg.current.setPointerCapture(e.pointerId);
    setTrail([point(e)]);
    return undefined;
  };
  const move = (e) => {
    if (trail) {
      const at = point(e).map((n, i) => clamp(n, 0, i ? size.h : size.w));
      setTrail((points) => (draw === 'pen' ? [...points, at] : [points[0], at]));
      return;
    }
    const held = drag.current;
    if (!held) return;
    const [x, y] = point(e);
    const [dx, dy] = [x - held.from[0], y - held.from[1]];
    if (!held.moved) {
      if (Math.hypot(dx, dy) < 2) return;
      held.moved = true;
      snapshot();
    }
    const { mark } = held;
    replace(held.how === 'size'
      ? resized(mark, mark.w + dx, mark.h + dy)
      // At least a corner stays on the page, so nothing can be lost off it.
      : { ...mark, x: clamp(mark.x + dx, 10 - mark.w, size.w - 10), y: clamp(mark.y + dy, 10 - mark.h, size.h - 10) });
  };
  const up = () => {
    drag.current = null;
    if (!trail) return;
    const xs = trail.map((p) => p[0]);
    const ys = trail.map((p) => p[1]);
    const box = { x: Math.min(...xs), y: Math.min(...ys) };
    box.w = Math.max(...xs) - box.x;
    box.h = Math.max(...ys) - box.y;
    setTrail(null);
    if (draw === 'box') {
      if (box.w > 3 && box.h > 3) onDrawn(box);
      return;
    }
    box.w = Math.max(box.w, 0.5);
    box.h = Math.max(box.h, 0.5);
    onDrawn({ ...box, strokes: [trail.map(([x, y]) => [(x - box.x) / box.w, (y - box.y) / box.h])] });
  };
  const key = (e, mark) => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      remove(mark.id);
      return;
    }
    const step = e.shiftKey ? 10 : 2;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!by) return;
    e.preventDefault();
    if (!e.repeat) snapshot();
    replace(e.altKey ? resized(mark, mark.w + by[0], mark.h + by[1]) : { ...mark, x: mark.x + by[0], y: mark.y + by[1] });
  };

  return (
    <PageStage pdf={doc.pdf} sizes={doc.sizes} index={index} onIndex={setIndex}>
      {size && (
        <svg
          ref={svg} className={`stage-marks is-live${draw ? ' is-drawing' : ''}`} viewBox={`0 0 ${size.w} ${size.h}`}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        >
          {marks.filter((mark) => mark.page === index || mark.all).map((mark) => (
            <g
              key={mark.id} tabIndex={0} role="button" className="mark" aria-pressed={mark.id === selected}
              aria-label={`${describe(mark)}. Arrow keys move it, Alt with arrow keys resizes it, Delete removes it.`}
              onPointerDown={(e) => begin(e, mark, 'move')} onFocus={() => select(mark.id)} onKeyDown={(e) => key(e, mark)}
            >
              <MarkShape mark={mark} pictures={pictures} />
              <rect className="mark-hit" x={mark.x - 4} y={mark.y - 4} width={mark.w + 8} height={mark.h + 8} />
              {mark.id === selected && !draw && (
                <g className="mark-corner" onPointerDown={(e) => begin(e, mark, 'size')}>
                  <circle cx={mark.x + mark.w + 4} cy={mark.y + mark.h + 4} r={size.w / 28} fill="transparent" />
                  <circle cx={mark.x + mark.w + 4} cy={mark.y + mark.h + 4} r={size.w / 90} />
                </g>
              )}
            </g>
          ))}
          {trail && draw === 'pen' && <polyline className="trail" points={trail.join(' ')} />}
          {trail?.length > 1 && draw === 'box' && (
            <rect
              className="trail" x={Math.min(trail[0][0], trail[1][0])} y={Math.min(trail[0][1], trail[1][1])}
              width={Math.abs(trail[0][0] - trail[1][0])} height={Math.abs(trail[0][1] - trail[1][1])}
            />
          )}
        </svg>
      )}
    </PageStage>
  );
}
