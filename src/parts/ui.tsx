import { useId, type ReactNode } from 'react'

type ButtonProps = { children: ReactNode; onClick?: () => void; main?: boolean; small?: boolean; label?: string; pressed?: boolean; disabled?: boolean }

/** One main button on each view; the rest are plain. */
export function Button({ children, onClick, main, small, label, pressed, disabled }: ButtonProps) {
  return (
    <button type="button" className={main ? 'main' : small ? 'small' : 'plain'} onClick={onClick} aria-label={label} aria-pressed={pressed} disabled={disabled}>
      {children}
    </button>
  )
}

type BoxProps = { label: string; value: string; onChange: (v: string) => void; lines?: number; type?: 'text' | 'date' | 'url' | 'number'; hint?: string }

/** A box to type in, with its label above it. A date has a year of four figures, so it can't be mistyped into nothing. */
export function Box({ label, value, onChange, lines, type = 'text', hint }: BoxProps) {
  const id = useId()
  const about = hint ? `${id}-hint` : undefined
  return (
    <div className="box">
      <label htmlFor={id}>{label}</label>
      {hint ? <p className="hint" id={about}>{hint}</p> : null}
      {lines ? (
        <textarea id={id} rows={lines} value={value} aria-describedby={about} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} type={type} value={value} max={type === 'date' ? '9999-12-31' : undefined} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined} aria-describedby={about} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  )
}

export function Tick({ label, checked, onChange, children }: { label: string; checked: boolean; onChange: () => void; children?: ReactNode }) {
  return (
    <label className="tick">
      <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} />
      <span>{children ?? label}</span>
    </label>
  )
}

/** A question asked in the page, never in a pop-up window. The view keeps its own main button, so these are plain. */
export function Confirm({ question, yes, no, onYes, onNo }: { question: string; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  return (
    <div className="confirm" role="group" aria-label={question}>
      <p>{question}</p>
      <div className="row">
        <Button onClick={onYes}>{yes}</Button>
        <Button onClick={onNo}>{no}</Button>
      </div>
    </div>
  )
}

export function Section({ title, children, level = 2 }: { title?: string; children: ReactNode; level?: 2 | 3 }) {
  const H = level === 2 ? 'h2' : 'h3'
  return (
    <section>
      {title ? <H>{title}</H> : null}
      {children}
    </section>
  )
}
