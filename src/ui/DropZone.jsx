import { useState } from 'react';

const ACCEPT = { image: 'image/*', pdf: 'application/pdf,.pdf', any: 'image/*,application/pdf,.pdf' };

/** A real file input inside a label, so keyboard and screen readers just work. */
export default function DropZone({ kind, multiple, onFiles, title, hint, compact, light }) {
  const [over, setOver] = useState(false);
  const [reading, setReading] = useState(false);

  const take = async (list) => {
    const files = [...list];
    if (!files.length) return;
    setReading(true);
    try {
      await onFiles(files);
    } finally {
      setReading(false);
    }
  };

  return (
    <label
      className={`drop${over ? ' is-over' : ''}${compact ? ' is-compact' : ''}${light ? ' is-light' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files);
      }}
    >
      <input
        type="file"
        accept={ACCEPT[kind]}
        multiple={multiple}
        onChange={(e) => {
          take(e.target.files);
          e.target.value = ''; // so the same file can be picked again
        }}
      />
      <span className="drop-title">{reading ? 'Reading…' : title}</span>
      {hint && <span className="drop-hint">{hint}</span>}
    </label>
  );
}
