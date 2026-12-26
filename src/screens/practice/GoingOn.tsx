import { useApp } from '../../parts/context'
import { Button } from '../../parts/ui'
import { packOf } from '../../rules/objectives'
import { reasonLine, unfinished } from '../../rules/practice/result'
import { stockOf } from '../../rules/practice/stock'
import type { SetRec } from '../../rules/practice/types'
import type { ObjectiveRec } from '../../rules/types'

/** Sets that aren't finished: still being answered, or with a wrong answer that has no reason yet. */
export function GoingOn({ objective, main }: { objective: ObjectiveRec; main: boolean }) {
  const app = useApp()
  const { world, ctx } = app
  const list = unfinished(world, objective.id)
  if (!list.length) return null
  const parts = packOf(ctx.packs, objective)?.parts
  const title = (s: SetRec) => {
    const all = stockOf(world).answers(s.id)
    const name = s.paper?.name ?? parts?.find((p) => p.id === s.part)?.name ?? 'Questions'
    return `${name}: ${all.filter((a) => a.choice !== undefined).length} of ${all.length} answered`
  }
  return (
    <section aria-label="Not finished">
      <h2>Not finished</h2>
      <ul className="plainlist">
        {list.map(({ set, needReason }, i) => (
          <li key={set.id}>
            <p>{set.stage === 'key' ? `${title(set)}. It needs its key.` : needReason ? `${title(set)}. ${reasonLine(needReason)}.` : `${title(set)}.`}</p>
            <Button main={main && i === 0} label={list.length > 1 ? `Carry on, ${title(set)}` : undefined} onClick={() => app.go({ screen: 'set', set: set.id })}>Carry on</Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
