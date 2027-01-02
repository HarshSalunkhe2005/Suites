/** File name and size helpers. Pure functions, no DOM. */

export function baseName(name) {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

/** Make text safe to use as a file name on Windows, macOS and Linux. */
export function safeName(text, fallback = 'suites') {
  const cleaned = Array.from(text.normalize('NFC'))
    .filter((ch) => ch.codePointAt(0) >= 32 && ch.codePointAt(0) !== 127)
    .join('')
    // Bidirectional controls can disguise an extension.
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, 120)
    .trim();
  if (!cleaned || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(cleaned)) return fallback;
  return cleaned;
}

/** Two files with one name would overwrite each other inside a ZIP. */
export function uniqueNames(names) {
  const used = new Set();
  return names.map((name) => {
    const base = baseName(name);
    const ext = name.slice(base.length);
    let candidate = name;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${base} (${n})${ext}`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** "1-3, 5" -> [[0, 1, 2], [4]]. Returns null when the text makes no sense. */
export function parseGroups(text, count) {
  const groups = [];
  for (const part of text.split(',')) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part);
    if (!match) return null;
    const from = Number(match[1]);
    const to = Number(match[2] ?? match[1]);
    if (from < 1 || to > count || from > to) return null;
    groups.push(Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i));
  }
  return groups;
}

/** "1-3, 5" -> [0, 1, 2, 4], sorted, each page once. */
export function parsePages(text, count) {
  const groups = parseGroups(text, count);
  return groups && [...new Set(groups.flat())].sort((a, b) => a - b);
}
