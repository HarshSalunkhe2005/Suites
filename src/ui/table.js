import { useCallback, useState } from 'react';
import { checkFiles } from '../engine/client';

/**
 * The cutting table: files stay on it while you move between tools, so a photo
 * you just cropped from can go straight to Compress.
 */
let onTable = [];
let nextKey = 1;

const wrap = (file) => ({ key: nextKey++, file });
export const filesOnTable = () => onTable;

export function useTable(kind, single = false) {
  const [items, setItems] = useState(() => {
    const matching = onTable.filter((item) => item.kind === kind);
    return single ? matching.slice(0, 1) : matching;
  });
  const [problems, setProblems] = useState([]);

  const change = useCallback((next) => {
    onTable = next;
    setItems(next);
  }, []);

  const add = useCallback(async (files) => {
    const checked = await checkFiles(files, kind);
    const problemList = [...checked.problems];
    let fresh = checked.good.map((file) => ({ ...wrap(file), kind }));
    if (single && fresh.length > 1) {
      problemList.push('This tool takes one file at a time, so only the first was added.');
      fresh = fresh.slice(0, 1);
    }
    setProblems(problemList);
    if (fresh.length) change(single ? fresh : [...items, ...fresh]);
    return fresh.length;
  }, [change, items, kind, single]);

  const clear = useCallback(() => {
    setProblems([]);
    change([]);
  }, [change]);

  return { items, problems, add, change, clear };
}

export async function putOnTable(files) {
  const image = await checkFiles(files, 'image');
  const pdf = await checkFiles(files, 'pdf');
  const kind = image.good.length >= pdf.good.length ? 'image' : 'pdf';
  const chosen = kind === 'image' ? image : pdf;
  onTable = chosen.good.map((file) => ({ ...wrap(file), kind }));
  return { kind, count: onTable.length, problems: chosen.problems };
}
