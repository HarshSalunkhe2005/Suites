/**
 * Marks are what Edit, Sign, Watermark and Page numbers all put on a page.
 * { page, type, x, y, w, h, angle, opacity, ... } in points, measured from the
 * top left of the page as it is seen on screen (after any page rotation).
 */
import { measureText } from './textbox';

export function textMark({ text, size, bold, ...rest }) {
  return { ...rest, type: 'text', text, size, bold, ...measureText(text, size, bold) };
}

const MARGIN = 28;

/** where: 'top-left' ... 'bottom-right'. */
export function pageNumberMarks(sizes, { where, size, start, style, skipFirst }) {
  const [vertical, side] = where.split('-');
  const first = skipFirst ? 1 : 0;
  const total = start + sizes.length - first - 1;
  return sizes.slice(first).map((page, i) => {
    const number = start + i;
    const text = { plain: `${number}`, page: `Page ${number}`, of: `${number} of ${total}` }[style];
    const mark = textMark({ text, size, color: '#1b1d21', page: i + first });
    mark.x = { left: MARGIN, center: (page.w - mark.w) / 2, right: page.w - MARGIN - mark.w }[side];
    mark.y = vertical === 'top' ? MARGIN : page.h - MARGIN - mark.h;
    return mark;
  });
}

/** content: { text, color } or { picture, ratio } (width / height). */
export function watermarkMarks(sizes, content, { layout, scale, opacity, angle }) {
  return sizes.flatMap((page, index) => {
    const unit = Math.min(page.w, page.h) * scale;
    let mark;
    if (content.picture) {
      mark = { type: 'image', picture: content.picture, w: unit, h: unit / content.ratio };
    } else {
      const probe = measureText(content.text, 100, true);
      mark = textMark({ text: content.text, size: (unit / probe.w) * 100, bold: true, color: content.color });
    }
    Object.assign(mark, { page: index, opacity, angle });
    if (layout === 'center') return [{ ...mark, x: (page.w - mark.w) / 2, y: (page.h - mark.h) / 2 }];
    const turn = (Math.abs(angle) * Math.PI) / 180;
    const stepX = (mark.w * Math.cos(turn) + mark.h * Math.sin(turn)) * 1.25;
    const stepY = (mark.w * Math.sin(turn) + mark.h * Math.cos(turn)) * 1.4 + 12;
    const columns = Math.min(12, Math.ceil(page.w / stepX));
    const rows = Math.min(40, Math.ceil(page.h / stepY));
    return Array.from({ length: columns * rows }, (_, i) => ({
      ...mark,
      x: ((i % columns) + 0.5) * (page.w / columns) - mark.w / 2,
      y: (Math.floor(i / columns) + 0.5) * (page.h / rows) - mark.h / 2,
    }));
  });
}
