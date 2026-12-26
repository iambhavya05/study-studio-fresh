import { useState } from 'react'
import { packOf } from '../../rules/objectives'
import type { PassageRec } from '../../rules/practice/types'
import type { ObjectiveRec } from '../../rules/types'
import { useApp } from '../context'

const paragraphs = (text: string) => text.split(/\n\s*\n/).map((p, i) => <p key={i} className="text">{p}</p>)

/** A passage above its question. It can be folded away. The exam's own way to read one comes first, with its label. */
export function Passage({ passage, objective }: { passage: PassageRec; objective?: ObjectiveRec }) {
  const app = useApp()
  const [open, setOpen] = useState(true)
  const pack = packOf(app.ctx.packs, objective)
  const how = pack?.passageSteps
  const label = how ? pack?.sources[how.from]?.label : undefined
  return (
    <section className="passage" aria-label={passage.title || 'Passage'}>
      <button type="button" className="foldline" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide the passage' : 'Show the passage'}</button>
      {open ? (
        <>
          {how ? (
            <div className="steps">
              <ol>{how.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              {label ? <span className="label">{label}</span> : null}
            </div>
          ) : null}
          {passage.title ? <h2>{passage.title}</h2> : null}
          {paragraphs(passage.text)}
        </>
      ) : null}
    </section>
  )
}

/** The same passage under a question that's been answered, closed until it's wanted. */
export function PassageAgain({ passage }: { passage: PassageRec }) {
  return (
    <details className="about">
      <summary>{`Passage: ${passage.title || 'no title'}`}</summary>
      {paragraphs(passage.text)}
    </details>
  )
}
