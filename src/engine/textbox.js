/** Text layout shared by the preview and the saved PDF, so both match. */
export const LINE = 1.2;
export const BASELINE = 0.92;
export const FONT = 'Helvetica, Arial, sans-serif';

let ctx;
export function measureText(text, size, bold) {
  ctx ??= new OffscreenCanvas(1, 1).getContext('2d');
  ctx.font = `${bold ? 'bold ' : ''}100px ${FONT}`;
  const lines = text.split('\n');
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
  return { w: Math.max(size / 2, (widest * size) / 100), h: lines.length * size * LINE };
}
