import { useId } from 'react';

/** Radio buttons drawn as a row of swatches. options: [value, label, detail?] */
export default function Choice({ label, value, options, onChange }) {
  const name = useId();
  return (
    <div className="field" role="radiogroup" aria-label={label}>
      <span className="field-label">{label}</span>
      <div className="choice">
        {options.map(([option, text, detail]) => (
          <label key={option}>
            <input type="radio" name={name} checked={option === value} onChange={() => onChange(option)} />
            <span>
              {text}
              {detail && <small>{detail}</small>}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
