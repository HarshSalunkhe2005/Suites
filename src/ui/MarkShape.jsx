import { BASELINE, FONT, LINE } from '../engine/textbox';

/** Draws one mark the way engine/stamp.js will save it. */
export default function MarkShape({ mark, pictures }) {
  const { x, y, w, h, opacity = 1 } = mark;
  if (mark.type === 'text') {
    return (
      <text fontFamily={FONT} fontSize={mark.size} fontWeight={mark.bold ? 700 : 400} fill={mark.color} opacity={opacity}>
        {mark.text.split('\n').map((line, i) => (
          <tspan key={i} x={x} y={y + mark.size * (BASELINE + i * LINE)} xmlSpace="preserve">{line}</tspan>
        ))}
      </text>
    );
  }
  if (mark.type === 'image') {
    return <image href={pictures[mark.picture]?.url} x={x} y={y} width={w} height={h} opacity={opacity} preserveAspectRatio="none" />;
  }
  if (mark.type === 'path') {
    const d = mark.strokes.map((stroke) => stroke
      .map(([px, py], i) => `${i ? 'L' : 'M'}${x + px * w} ${y + py * h}`).join('') + (stroke.length === 1 ? 'h0' : '')).join('');
    return <path d={d} fill="none" stroke={mark.color} strokeWidth={mark.stroke} strokeLinecap="round" strokeLinejoin="round" />;
  }
  return (
    <rect
      x={x} y={y} width={w} height={h} opacity={opacity}
      fill={mark.fill ?? 'transparent'} stroke={mark.stroke ? mark.color : 'none'} strokeWidth={mark.stroke}
      className={mark.blend ? 'is-marker' : undefined}
    />
  );
}
