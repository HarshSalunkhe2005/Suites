import { useState } from 'react';

/** fields: [label, value, onChange]. One tick shows them all. */
export default function PasswordFields({ fields, fresh }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      {fields.map(([label, value, onChange]) => (
        <label className="field" key={label}>
          <span className="field-label">{label}</span>
          <input type={shown ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'off'} spellCheck="false" value={value} onChange={(e) => onChange(e.target.value)} />
        </label>
      ))}
      <label className="tick">
        <input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} />
        Show what I type
      </label>
    </>
  );
}
