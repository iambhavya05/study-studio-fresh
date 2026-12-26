import { say } from '../../rules/practice/act'
import { MAX_LINE } from '../../rules/practice/paper'
import { stockOf, type Outcome } from '../../rules/practice/stock'
import { letter, type AnswerRec } from '../../rules/practice/types'
import { useApp } from '../context'
import { Select } from '../Select'
import { Box } from '../ui'
import { Reasons } from './AnswerCard'
import { subjectOptions } from './QuestionInfo'

/** One number of a paper that's been marked. A wrong one takes a reason and, if they like, a subject and a line. */
export function PaperCard({ a, outcome, title }: { a: AnswerRec; outcome: Outcome; title: string }) {
  const app = useApp()
  const stock = stockOf(app.world)
  const said = stock.said(a.set, a.no)
  const right = stock.key(a.set, a.no)
  const keep = (what: 'subject' | 'line', value: string) => app.update((w, id) => say(w, id, a.set, a.no, what, value || undefined))
  return (
    <article className={`answered ${outcome}`} aria-label={title}>
      <h3>{title}</h3>
      <p>{`Your answer: ${a.choice === undefined ? 'none' : letter(a.choice)}`}</p>
      <p>{outcome === 'right' || right === undefined ? 'Right.' : `The right answer: ${letter(right)}`}</p>
      {outcome === 'wrong' ? (
        <>
          <Reasons a={a} />
          <Select label="Its subject (optional)" value={said.subject ?? ''} options={subjectOptions(app.world, 'No subject')} onChange={(v) => keep('subject', v)} />
          <Box label="One line in your own words (optional)" hint={`Up to ${MAX_LINE} characters. Don't copy the question here.`} value={said.line ?? ''} lines={2}
            onChange={(v) => keep('line', v.slice(0, MAX_LINE))} />
        </>
      ) : null}
    </article>
  )
}
