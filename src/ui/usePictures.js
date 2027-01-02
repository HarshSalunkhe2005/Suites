import { useEffect, useRef, useState } from 'react';
import { decode, run } from '../engine/client';

/** Pictures placed on pages: a preview address and the bytes to embed. */
export function usePictures() {
  const [pictures, setPictures] = useState({});
  const urls = useRef([]);
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  /** Re-encoding drops a photo's metadata and turns it upright. */
  const add = async (file) => {
    const bitmap = await decode(file);
    const ratio = bitmap.width / bitmap.height;
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await run('encode', { bitmap, options: { type, quality: 0.9, scale } }, { transfer: [bitmap] });
    const key = crypto.randomUUID();
    const url = URL.createObjectURL(blob);
    urls.current.push(url);
    setPictures((old) => ({ ...old, [key]: { url, blob } }));
    return { key, ratio };
  };
  return { pictures, add };
}

export async function pictureBytes(pictures, marks) {
  const used = [...new Set(marks.map((mark) => mark.picture).filter(Boolean))];
  return Object.fromEntries(await Promise.all(used.map(async (key) => [key, new Uint8Array(await pictures[key].blob.arrayBuffer())])));
}
