import { diffWordsWithSpace } from 'diff';
import { ToolError } from './errors';

const CONTEXT = 90;

/** Long runs of unchanged text are folded to a few words each side. */
export function fold(parts) {
  return parts.map((part, i) => {
    if (part.added || part.removed || part.value.length <= CONTEXT * 2.5) return part;
    const start = i === 0 ? '' : `${part.value.slice(0, CONTEXT)} `;
    const end = i === parts.length - 1 ? '' : ` ${part.value.slice(-CONTEXT)}`;
    return { value: `${start}[…]${end}`, folded: true };
  });
}

export function compareText(before, after) {
  const parts = diffWordsWithSpace(before, after, { timeout: 15_000 });
  if (!parts) throw new ToolError('These two are too different to compare word by word.');
  const words = (key) => parts.filter((p) => p[key]).reduce((sum, p) => sum + (p.value.match(/\S+/g)?.length ?? 0), 0);
  return { parts: fold(parts), added: words('added'), removed: words('removed') };
}
