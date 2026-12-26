import { useState } from 'react'
import { useApp } from '../../parts/context'
import type { PracticeView } from '../../parts/route'
import { Select } from '../../parts/Select'
import { Button } from '../../parts/ui'
import { openSession } from '../../rules/actions'
import { indexOf } from '../../rules/index'
import { openOrder, packOf } from '../../rules/objectives'
import { choiceParts, choicesFor } from '../../rules/practice/choose'
import { onlyToday } from '../../rules/practice/today'
import { offer } from '../../rules/today'
import { AddPaper } from './AddPaper'
import { AddQuestions } from './AddQuestions'
import { GoingOn } from './GoingOn'
import { Questions } from './Questions'
import { Sets } from './Sets'
import { reached, TodaysNumber } from './TodaysNumber'

/** Practice, for one objective at a time. It starts with the one in front. */
export function Practice({ objective, view }: { objective?: string; view?: PracticeView }) {
  const app = useApp()
  const { world, ctx } = app
  const [chosen, setChosen] = useState('')
  const order = openOrder(world, ctx.today)
  const o = order.find((x) => x.id === objective) ?? order[0]
  if (!o) {
    return (
      <section>
        <h1>Practice</h1>
        <p>There's no objective yet.</p>
        <Button main onClick={() => app.go({ screen: 'today' })}>Today</Button>
      </section>
    )
  }
  if (view === 'add') return <AddQuestions objective={o} />
  const pack = packOf(ctx.packs, o)
  const parts = choiceParts(pack)
  if (view === 'paper' && parts.length) return <AddPaper objective={o} />
  const only = onlyToday(world, o, ctx.today)
  const study = Boolean(reached(world, o, pack, ctx.today)?.mistakes)
  const none = !pack && !choicesFor(world, o)[0].have
  const today = offer(world, ctx)
  const start = (subject: string) => {
    app.update((w, id) => openSession(w, id, ctx, subject).world)
    app.go({ screen: 'subject', subject })
  }
  return (
    <>
      <h1>Practice</h1>
      {order.length > 1
        ? <Select label="Practising for" value={o.id} options={order.map((x) => ({ value: x.id, label: x.words }))} onChange={(id) => app.go({ screen: 'practice', objective: id })} />
        : <p>{`For ${o.words}`}</p>}
      <TodaysNumber objective={o} main={!chosen} />
      <GoingOn objective={o} main={!chosen && !study} />
      {none ? (
        <section aria-label="Sets">
          <p>There are no questions for this yet. Add some below, or study a subject first.</p>
          {today.rule !== 6 ? <Button onClick={() => start(today.subject)}>{`Study ${indexOf(world).name(today.subject)}`}</Button> : null}
        </section>
      ) : pack ? parts.map((p) => <Sets key={p.id} objective={o} pack={pack} part={p} day={only} chosen={chosen} onChoose={setChosen} />)
        : <Sets objective={o} day={only} chosen={chosen} onChoose={setChosen} />}
      {parts.length ? (
        <section aria-label="A paper you have">
          <h2>A paper you have</h2>
          <p>Answer a paper or a PDF of your own, with the clock and the marking of this exam.</p>
          <Button onClick={() => app.go({ screen: 'practice', objective: o.id, view: 'paper' })}>Use a paper you have</Button>
        </section>
      ) : null}
      <Questions objective={o} />
    </>
  )
}
