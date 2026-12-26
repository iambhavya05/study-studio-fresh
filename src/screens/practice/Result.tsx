import type { ReactNode } from 'react'
import { useApp } from '../../parts/context'
import { AnswerCard } from '../../parts/practice/AnswerCard'
import { PaperCard } from '../../parts/practice/PaperCard'
import { Button } from '../../parts/ui'
import { updateSession } from '../../rules/actions'
import { changeSet } from '../../rules/practice/act'
import { reasonLine, resultOf, secondsUsed, uncheckedLine } from '../../rules/practice/result'
import { showTime, tallyLine, working } from '../../rules/practice/score'
import type { Outcome } from '../../rules/practice/stock'
import type { SetRec } from '../../rules/practice/types'

/** A set that's been marked: the working, the time, a line for each subject, then each question. */
export function Result({ set }: { set: SetRec }) {
  const app = useApp()
  const { world } = app
  const r = resultOf(world, set.id)
  const session = set.session ? world.records[set.session] : undefined
  const open = session?.t === 'session' && session.open ? session : undefined
  const of = (outcome: Outcome) => r.rows.map((x, i) => ({ ...x, place: i + 1 })).filter((x) => x.outcome === outcome)
  const wrong = of('wrong')
  const lookAt = () => {
    if (!open) return
    app.update((w, id) => updateSession(w, id, open.id, { step: 'look' }))
    app.go({ screen: 'subject', subject: open.subject })
  }
  const group = (title: string, outcome: Outcome): ReactNode => {
    const list = of(outcome)
    if (!list.length) return null
    return (
      <section>
        <h2>{`${title} (${list.length})`}</h2>
        {list.map((x) => (set.paper
          ? <PaperCard key={x.a.id} a={x.a} outcome={outcome} title={`Question ${x.a.no}`} />
          : <AnswerCard key={x.a.id} a={x.a} outcome={outcome} title={`Question ${x.place}`} />))}
      </section>
    )
  }
  const unchecked = uncheckedLine(r.unchecked)
  return (
    <section aria-label="Result">
      <h1>{set.paper?.name ?? 'Your set'}</h1>
      {set.until && set.ended === set.until ? <p>The time ran out. Your answers are kept.</p> : null}
      <p className="score">{set.marking ? working(r.counts, set.marking) : `${tallyLine(r.counts)}.`}</p>
      <p>{`Time used: ${showTime(secondsUsed(world, set))}${set.limit ? ` of ${showTime(set.limit)}` : ''}.`}</p>
      <ul className="plainlist">{r.subjects.map((s) => <li key={s.name}>{`${s.name}: ${s.right} of ${s.all}`}</li>)}</ul>
      {unchecked ? <p>{unchecked}</p> : null}
      {r.noKey ? <p>{r.noKey === 1 ? '1 number had no letter in the key, so it was left out.' : `${r.noKey} numbers had no letter in the key, so they were left out.`}</p> : null}
      {r.needReason ? <p role="status">{reasonLine(r.needReason)}</p> : null}
      <div className="row">
        {open ? <Button main onClick={lookAt}>Go on to Look</Button> : null}
        {wrong.length ? <Button main={!open} disabled={r.needReason > 0} onClick={() => app.go({ screen: 'mistakes' })}>Study the mistakes</Button> : null}
        <Button main={!open && !wrong.length} onClick={() => app.go({ screen: 'practice', objective: set.objective })}>Back to Practice</Button>
        {set.paper ? <Button small onClick={() => app.update((w, id) => changeSet(w, id, set.id, { stage: 'key' }))}>Change the key</Button> : null}
      </div>
      {group('Wrong', 'wrong')}
      {group('Blank', 'blank')}
      {group('Right', 'right')}
    </section>
  )
}
