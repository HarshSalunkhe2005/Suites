import { useState } from 'react';

const EMPTY = { owner: null, marks: [], past: [], index: 0, selected: null };
let nextId = 1;

/** The marks on one file, with undo. A new file starts clean. */
export function useMarks(owner, sizes, onChange) {
  const [stored, setStored] = useState(EMPTY);
  const state = stored.owner === owner ? stored : { ...EMPTY, owner };
  const update = (change) => setStored((old) => {
    const now = old.owner === owner ? old : { ...EMPTY, owner };
    return { ...now, ...change(now) };
  });
  const edit = (change) => {
    onChange();
    update(change);
  };
  const keep = (now) => [...now.past.slice(-49), now.marks];
  const page = sizes[state.index];

  return {
    ...state,
    current: state.marks.find((mark) => mark.id === state.selected),
    setIndex: (index) => update(() => ({ index, selected: null })),
    select: (selected) => update(() => ({ selected })),
    snapshot: () => update((now) => ({ past: keep(now) })),
    replace: (mark) => edit((now) => ({ marks: now.marks.map((m) => (m.id === mark.id ? mark : m)) })),
    /** Without x and y it lands in the middle of the page on screen. */
    add: (mark) => {
      const id = nextId++;
      edit((now) => {
        const placed = { x: (page.w - mark.w) / 2, y: (page.h - mark.h) / 2, page: now.index, ...mark, id };
        // Step down past anything already there, so nothing hides under it.
        const hidden = () => now.marks.some((m) => m.page === now.index && Math.abs(m.y - placed.y) < 12 && Math.abs(m.x + m.w / 2 - placed.x - placed.w / 2) < 12);
        while (!('y' in mark) && hidden() && placed.y + placed.h + 30 < page.h) placed.y += 30;
        return { past: keep(now), selected: id, marks: [...now.marks, placed] };
      });
    },
    remove: (id) => edit((now) => ({ past: keep(now), selected: null, marks: now.marks.filter((m) => m.id !== id) })),
    undo: () => edit((now) => ({ past: now.past.slice(0, -1), marks: now.past.at(-1) ?? [], selected: null })),
  };
}
