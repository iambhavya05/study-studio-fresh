import { useId } from 'react'

type SelectProps = { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; hint?: string }

/** One choice from a list that may be long. The phone shows it in its own way. */
export function Select({ label, value, onChange, options, hint }: SelectProps) {
  const id = useId()
  return (
    <div className="box">
      <label htmlFor={id}>{label}</label>
      {hint ? <p className="hint" id={`${id}-hint`}>{hint}</p> : null}
      <select id={id} value={value} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}
