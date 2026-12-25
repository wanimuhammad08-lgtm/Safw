import { Minus, Plus } from "lucide-react";

export default function TextSizeControl({ label, value, min, max, onChange }) {
  return (
    <div className="step">
      <span>{label} text size</span>
      <div className="controls">
        <button type="button" className="icon" aria-label={"Smaller " + label}
          disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Minus />
        </button>
        <b aria-live="polite">{value} px</b>
        <button type="button" className="icon" aria-label={"Larger " + label}
          disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus />
        </button>
      </div>
    </div>
  );
}
