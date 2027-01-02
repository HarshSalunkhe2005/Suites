/** Turn a PDF's loose text pieces back into lines, headings, lists and tables. */

/** items: PDF.js text items of one page. Returns lines: [{ size, x, y, bold, cells: [{ x, text }] }]. */
export function toLines(items, isBold = () => false) {
  const lines = [];
  let line = null;
  let end = 0;
  for (const item of items) {
    if (!item.str) continue;
    const [a, b, , , x, y] = item.transform;
    const size = Math.hypot(a, b) || item.height || 1;
    const blank = !item.str.trim();
    if (!line || Math.abs(y - line.y) > size * 0.5 || x < end - size * 2) {
      if (blank) continue;
      line = { size, x, y, bold: isBold(item.fontName), cells: [{ x, text: '' }] };
      lines.push(line);
      end = x;
    }
    if (blank) continue; // The gap itself is measured, so spaces add nothing.
    const gap = x - end;
    const cell = line.cells.at(-1);
    if (gap > line.size * 1.8 && cell.text) line.cells.push({ x, text: item.str });
    else cell.text += (gap > line.size * 0.15 && cell.text && !/\s$/.test(cell.text) ? ' ' : '') + item.str;
    line.size = Math.max(line.size, size);
    line.bold &&= isBold(item.fontName);
    end = x + item.width;
  }
  return lines.map((l) => ({ ...l, cells: l.cells.map((c) => ({ ...c, text: c.text.replace(/\s+/g, ' ').trim() })).filter((c) => c.text) }))
    .filter((l) => l.cells.length);
}

const BULLET = /^[•◦▪‣●–-]\s*(?=\S)/;
const sameColumns = (a, b) => a.cells.length > 1 && a.cells.length === b.cells.length
  && a.cells.every((cell, i) => Math.abs(cell.x - b.cells[i].x) < a.size * 4);

/** The size most of the text is set in. */
export function bodySize(pages) {
  const weight = new Map();
  for (const line of pages.flat()) {
    const key = Math.round(line.size * 2) / 2;
    const letters = line.cells.reduce((sum, cell) => sum + cell.text.length, 0);
    weight.set(key, (weight.get(key) ?? 0) + letters);
  }
  return [...weight].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 12;
}

/** Blocks: { type: 'heading', level } | 'paragraph' | 'bullet' | { type: 'table', rows }. */
export function toBlocks(lines, body) {
  const blocks = [];
  let last = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let stop = i;
    while (stop + 1 < lines.length && sameColumns(line, lines[stop + 1])) stop++;
    if (stop > i) {
      blocks.push({ type: 'table', rows: lines.slice(i, stop + 1).map((row) => row.cells.map((cell) => cell.text)) });
      i = stop;
      last = null;
      continue;
    }
    const text = line.cells.map((cell) => cell.text).join(line.cells.length > 1 ? '   ' : ' ');
    const ratio = line.size / body;
    const level = ratio > 1.6 ? 1 : ratio > 1.25 ? 2 : ratio > 1.1 || (line.bold && text.length < 80) ? 3 : 0;
    const previous = lines[i - 1];
    const near = previous && previous.y - line.y > 0 && previous.y - line.y < line.size * 1.7;
    if (BULLET.test(text)) last = { type: 'bullet', text: text.replace(BULLET, '') };
    else if (level) {
      if (last?.type === 'heading' && last.level === level && near) {
        last.text += ` ${text}`;
        continue;
      }
      last = { type: 'heading', level, text };
    } else if (last && last.type !== 'heading' && near) {
      // A word broken over two lines loses its hyphen.
      last.text = /\p{Ll}-$/u.test(last.text) && /^\p{Ll}/u.test(text) ? last.text.slice(0, -1) + text : `${last.text} ${text}`;
      continue;
    } else last = { type: 'paragraph', text };
    blocks.push(last);
  }
  return blocks;
}

export const toText = (blocks) => blocks.map((block) => {
  if (block.type === 'table') return block.rows.map((row) => row.join('\t')).join('\n');
  return block.type === 'bullet' ? `• ${block.text}` : block.text;
}).join('\n\n');

const escapeMd = (text) => text.replace(/([\\`*_[\]<>|])/g, '\\$1');

export const toMarkdown = (blocks) => blocks.map((block, i) => {
  if (block.type === 'table') {
    const rows = block.rows.map((row) => `| ${row.map(escapeMd).join(' | ')} |`);
    rows.splice(1, 0, `|${' --- |'.repeat(block.rows[0].length)}`);
    return `${rows.join('\n')}\n`;
  }
  if (block.type === 'heading') return `${'#'.repeat(block.level)} ${escapeMd(block.text)}\n`;
  if (block.type === 'bullet') return `- ${escapeMd(block.text)}${blocks[i + 1]?.type === 'bullet' ? '' : '\n'}`;
  // A line starting like a list or heading must not turn into one.
  return `${escapeMd(block.text).replace(/^(#|[-+](?=\s)|\d+(?=[.)]\s))/, (m) => (/\d/.test(m) ? `${m}\\` : `\\${m}`))}\n`;
}).join('\n');
