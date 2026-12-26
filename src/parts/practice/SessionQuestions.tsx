import { packOf } from '../../rules/objectives'
import { startSet } from '../../rules/practice/act'
import { subjectSet } from '../../rules/practice/choose'
import { stockOf } from '../../rules/practice/stock'
import type { ObjectiveRec, SessionRec } from '../../rules/types'
import { useApp } from '../context'
import { Button } from '../ui'

/** In Try: a few questions on this subject, slowly. Then the session goes on to Look. */
export function SessionQuestions({ session, objective }: { session: SessionRec; objective?: ObjectiveRec }) {
  const app = useApp()
  const { world, ctx } = app
  if (!objective) return null
  const going = stockOf(world).sets.find((s) => s.session === session.id && s.stage === 'open')
  const { items, part } = subjectSet(world, objective, packOf(ctx.packs, objective), session.subject)
  if (!going && !items.length) return null
  const start = () => {
    let set = going?.id ?? ''
    if (!going) {
      app.update((w, id) => {
        const s = startSet(w, id, { objective: objective.id, part, way: 'slowly', items, session: session.id, now: { iso: app.now().toISOString(), day: ctx.today } })
        set = s.set
        return s.world
      })
    }
    app.go({ screen: 'set', set })
  }
  return <Button onClick={start}>{going ? 'Carry on with the questions' : `Answer questions on this (${items.length})`}</Button>
}
