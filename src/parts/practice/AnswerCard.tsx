import { say, setFact } from '../../rules/practice/act'
import { stockOf, type Outcome } from '../../rules/practice/stock'
import { letter, REASONS, type AnswerRec, type SetRec } from '../../rules/practice/types'
import { useApp } from '../context'
import { Button } from '../ui'
import { PassageAgain } from './Passage'
import { QuestionInfo } from './QuestionInfo'

/** One reason for a wrong answer. */
export function Reasons({ a }: { a: AnswerRec }) {
  const app = useApp()
  const { reason } = stockOf(app.world).said(a.set, a.no)
  return (
    <div className="reasons" role="group" aria-label={`Why number ${a.no} went wrong`}>
      {REASONS.map((r) => (
        <Button key={r.id} small pressed={reason === r.id} onClick={() => app.update((w, id) => say(w, id, a.set, a.no, 'reason', r.id))}>{r.label}</Button>
      ))}
    </div>
  )
}

/** "This question is wrong": takes it out of everything, as if it had never been asked. */
export function WrongQuestion({ item, onDone }: { item: string; onDone?: () => void }) {
  const app = useApp()
  return <Button small onClick={() => { app.update((w, id) => setFact(w, id, item, 'aside', app.ctx.today)); onDone?.() }}>This question is wrong</Button>
}

/** A question that's been marked: their answer, the right one, WHY, its source and its label. */
export function AnswerCard({ a, outcome, title }: { set: SetRec; a: AnswerRec; outcome: Outcome; title: string }) {
  const app = useApp()
  const stock = stockOf(app.world)
  const item = stock.item(a.item)
  if (!item) return null
  const passage = stock.passage(item.passage)
  const option = (c: number | undefined) => (c === undefined ? 'none' : `${letter(c)}) ${item.options[c]}`)
  return (
    <article className={`answered ${outcome}`} aria-label={title}>
      <h3>{title}</h3>
      {passage ? <PassageAgain passage={passage} /> : null}
      <p className="question text">{item.text}</p>
      <p className="text">{`Your answer: ${option(a.choice)}`}</p>
      {outcome === 'right' ? <p>Right.</p> : <p className="text">{`The right answer: ${option(item.answer)}`}</p>}
      {item.why ? <p className="text">{item.why}</p> : null}
      {outcome === 'wrong' ? <Reasons a={a} /> : null}
      <QuestionInfo item={item} tools />
      <WrongQuestion item={item.id} />
    </article>
  )
}
