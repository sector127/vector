// Form controls shared by the visualizer and the CAD page
import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';

export function Segmented({ value, onChange, options, label }) {
  return (
    <div className="segmented-control" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.val}
          className={`segment-btn ${value === o.val ? 'active' : ''}`}
          onClick={() => onChange(o.val)}
          aria-pressed={value === o.val}
          type="button"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Labelled − value + control. Typing only applies in-range values; blur settles anything else.
export function SizeStepper({ label, value, min, max, step, onChange, ts, unit = ts.cm }) {
  const [draft, setDraft] = useState(null);
  const clamp = (v) => Math.min(max, Math.max(min, Math.round(v)));
  const inRange = (v) => Number.isFinite(v) && v >= min && v <= max;

  return (
    <div className="sign-size-row">
      <span className="sign-size-label">{label}</span>
      <div className="sign-size-stepper" role="group" aria-label={label}>
        <button type="button" onClick={() => onChange(clamp(value - step))} disabled={value <= min} aria-label={`${label}: ${ts.smaller}`}>
          <Minus size={17} />
        </button>
        <label className="sign-size-value" title={label}>
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            step={step}
            value={draft ?? value}
            onChange={(e) => {
              setDraft(e.target.value);
              const n = Number(e.target.value);
              if (e.target.value && inRange(n)) onChange(Math.round(n));
            }}
            onBlur={() => {
              if (draft) onChange(clamp(Number(draft)));
              setDraft(null);
            }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            aria-label={`${label}, ${unit}`}
          />
          <span>{unit}</span>
        </label>
        <button type="button" onClick={() => onChange(clamp(value + step))} disabled={value >= max} aria-label={`${label}: ${ts.bigger}`}>
          <Plus size={17} />
        </button>
      </div>
    </div>
  );
}
