import { useState } from 'react'
import { useApp } from '../../parts/context'
import type { PracticeView } from '../../parts/route'
import { Select } from '../../parts/Select'
import { Button } from '../../parts/ui'
import { openSession } from '../../rules/actions'
import { indexOf } from '../../rules/index'
import { openOrder, packOf } from '../../rules/objectives'
import { choiceParts, choicesFor } from '../../rules/practice/choose'
import { offer } from '../../rules/today'
import { AddQuestions } from './AddQuestions'
import { GoingOn } from './GoingOn'
import { Questions } from './Questions'
import { Sets } from './Sets'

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
      <GoingOn objective={o} main={!chosen} />
      {none ? (
        <section aria-label="Sets">
          <p>There are no questions for this yet. Add some below, or study a subject first.</p>
          {today.rule !== 6 ? <Button onClick={() => start(today.subject)}>{`Study ${indexOf(world).name(today.subject)}`}</Button> : null}
        </section>
      ) : pack ? choiceParts(pack).map((p) => <Sets key={p.id} objective={o} pack={pack} part={p} chosen={chosen} onChoose={setChosen} />)
        : <Sets objective={o} chosen={chosen} onChoose={setChosen} />}
      <Questions objective={o} />
    </>
  )
}
