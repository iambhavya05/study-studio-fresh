import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../parts/context'
import { WrongQuestion } from '../../parts/practice/AnswerCard'
import { blankLine, Blanks } from '../../parts/practice/Blanks'
import { Clock, isLow, useLeft } from '../../parts/practice/Clock'
import { Passage } from '../../parts/practice/Passage'
import { QuestionInfo } from '../../parts/practice/QuestionInfo'
import { Button } from '../../parts/ui'
import { useSeconds } from '../../parts/useSeconds'
import { indexOf } from '../../rules/index'
import { changeAnswer, changeSet, choose, endSet, ruleOut } from '../../rules/practice/act'
import { losesMarks } from '../../rules/practice/score'
import { stockOf } from '../../rules/practice/stock'
import { letter, type AnswerRec, type SetRec } from '../../rules/practice/types'

/** A set, one question at a time, under its passage. */
export function Answering({ set }: { set: SetRec }) {
  const app = useApp()
  const { world, ctx } = app
  const stock = stockOf(world)
  const rows = stock.answers(set.id)
  const from = rows.findIndex((r) => r.no >= set.at)
  const at = from === -1 ? rows.length - 1 : from
  const a: AnswerRec | undefined = rows[at]
  const item = stock.item(a?.item)
  const passage = stock.passage(item?.passage)
  const [warned, setWarned] = useState('')
  const [ending, setEnding] = useState(false)
  const [told, setTold] = useState(false)
  const left = useLeft(set)
  const head = useRef<HTMLHeadingElement>(null)
  const shown = useRef({ id: a?.id, passage: passage?.id })

  useSeconds(a?.id ?? '', (seconds) => app.update((w, id) => changeAnswer(w, id, a?.id ?? '', (x) => ({ seconds: x.seconds + seconds }))))
  // The next question starts at its own words, or at the top if it brings a new passage.
  useEffect(() => {
    if (shown.current.id === a?.id) return
    const same = passage && shown.current.passage === passage.id
    shown.current = { id: a?.id, passage: passage?.id }
    head.current?.focus({ preventScroll: true })
    if (same) head.current?.scrollIntoView?.({ block: 'start' })
    else window.scrollTo?.(0, 0)
  }, [a?.id, passage])

  const end = () => {
    app.update((w, id) => endSet(w, id, set.id, { iso: app.now().toISOString(), day: ctx.today }))
    window.scrollTo?.(0, 0)
  }
  if (!a || !item) return <section><p>Every question in this set is set aside.</p><Button main onClick={end}>End the set</Button></section>

  const slowly = set.way === 'slowly'
  const loses = losesMarks(set.marking?.blank)
  const blanks = rows.filter((r) => r.choice === undefined)
  const answered = a.choice !== undefined
  const marked = slowly && answered
  const last = at === rows.length - 1
  const low = isLow(set, left) && blanks.length > 0 && loses && !told
  const asking = low || (ending && blanks.length > 0)

  const jump = (no: number) => {
    setWarned('')
    setEnding(false)
    app.update((w, id) => changeSet(w, id, set.id, { at: no }))
  }
  /** Moves on. Where a blank loses marks, the first try says what it costs and stays. */
  const leave = (to: () => void) => {
    if (!answered && loses && warned !== a.id) return setWarned(a.id)
    to()
  }
  const finish = () => { if (blanks.length) setEnding(true); else end() }
  const next = () => leave(() => { if (last) finish(); else jump(rows[at + 1].no) })

  return (
    <section className="answering" aria-label="A set">
      <Clock left={left} />
      <div className="numbers" role="group" aria-label="Questions">
        {rows.map((r, i) => (
          <button key={r.id} type="button" className={r.choice === undefined ? 'number' : 'number full'} aria-current={r.id === a.id ? 'true' : undefined}
            aria-label={`Question ${i + 1}, ${r.choice === undefined ? 'not answered' : 'answered'}`} onClick={() => { if (r.id !== a.id) leave(() => jump(r.no)) }}>{i + 1}</button>
        ))}
      </div>
      {asking ? <Blanks count={blanks.length} marking={set.marking} onFirst={() => { setTold(low || told); jump(blanks[0].no) }} onEnd={end} /> : null}
      {passage ? <Passage key={passage.id} passage={passage} objective={indexOf(world).objective(set.objective)} /> : null}
      <h2 ref={head} tabIndex={-1}>{`Question ${at + 1} of ${rows.length}`}</h2>
      <p className="question text">{item.text}</p>
      {!a.open ? <Button main={!asking} onClick={() => app.update((w, id) => changeAnswer(w, id, a.id, () => ({ open: true })))}>Show the options</Button> : (
        <ul className="options">
          {item.options.map((text, c) => {
            const out = a.out.includes(c)
            const mine = a.choice === c
            const says = marked ? [mine ? 'Your answer.' : '', item.answer === c ? 'The right answer.' : ''].filter(Boolean).join(' ') : ''
            return (
              <li key={c}>
                <button type="button" className={`option${out ? ' out' : ''}`} aria-pressed={mine} disabled={marked} aria-label={`${letter(c)}) ${text}${out ? ', ruled out' : ''}`}
                  onClick={() => { setWarned(''); app.update((w, id) => choose(w, id, a.id, c, ctx.today)) }}><span>{`${letter(c)}) ${text}`}</span></button>
                {says ? <p className="says">{says}</p> : null}
                {!marked ? <Button small label={out ? `Bring back ${letter(c)}` : `Rule out ${letter(c)}`} onClick={() => app.update((w, id) => ruleOut(w, id, a.id, c))}>{out ? 'Bring back' : 'Rule out'}</Button> : null}
              </li>
            )
          })}
        </ul>
      )}
      {marked ? (
        <div role="status">
          <p>{a.choice === item.answer ? 'Right.' : `The right answer is ${letter(item.answer as number)}.`}</p>
          {item.why ? <p className="text">{item.why}</p> : null}
        </div>
      ) : null}
      {warned === a.id && !answered && set.marking ? <p role="alert">{blankLine(set.marking)}</p> : null}
      <div className="row">
        <Button main={answered && !asking} onClick={next}>{!answered && !loses ? 'Skip' : last && answered ? 'End the set' : 'Next'}</Button>
      </div>
      <QuestionInfo item={item} tools={marked} />
      {marked ? <WrongQuestion item={item.id} /> : null}
      {last && answered ? null : <Button small onClick={finish}>End the set</Button>}
    </section>
  )
}
