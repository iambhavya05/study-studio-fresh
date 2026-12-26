import { letter } from '../../rules/practice/types'

type LettersProps = { no: number; options: number; value?: number; what: string; onPick: (choice: number) => void }

/** One number of a paper, with its letters as large buttons. */
export function Letters({ no, options, value, what, onPick }: LettersProps) {
  return (
    <div className="letters" role="group" aria-label={`${what} ${no}`} id={`number-${no}`} tabIndex={-1}>
      <span className="no">{no}</span>
      {Array.from({ length: options }, (_, c) => (
        <button key={c} type="button" className="letter" aria-pressed={value === c} aria-label={`${no}, ${letter(c)}`} onClick={() => onPick(c)}>{letter(c)}</button>
      ))}
    </div>
  )
}
