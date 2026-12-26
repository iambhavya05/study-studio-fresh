import { useState } from 'react'
import { useApp } from '../parts/context'
import { AnswerCard } from '../parts/practice/AnswerCard'
import { PaperCard } from '../parts/practice/PaperCard'
import { Button } from '../parts/ui'
import { showDay } from '../rules/days'
import { indexOf } from '../rules/index'
import { packOf } from '../rules/objectives'
import { say, startSet } from '../rules/practice/act'
import { partOf } from '../rules/practice/choose'
import { groupsOf, wentWrong, type Group, type Miss } from '../rules/practice/mistakes'
import { stockOf } from '../rules/practice/stock'
import type { ItemRec } from '../rules/practice/types'
import { MARK_WORDS } from '../rules/returns'

function Row({ m }: { m: Miss }) {
  const app = useApp()
  const day = `Answered on ${showDay(m.day)}`
  if (!m.set.paper) return <AnswerCard a={m.a} outcome={m.outcome} title={day} />
  return (
    <>
      <PaperCard a={m.a} outcome={m.outcome} title={`${m.set.paper.name}, question ${m.a.no}`} />
      <p>{`${day}.`}</p>
      {app.ctx.today > m.day ? <Button small onClick={() => app.update((w, id) => say(w, id, m.set.id, m.a.no, 'done', app.ctx.today))}>I can do this now</Button> : null}
    </>
  )
}

/** One group, closed until it's wanted. "Practise these" makes a set of its questions, slowly. */
function GroupOf({ g }: { g: Group }) {
  const app = useApp()
  const { world, ctx } = app
  const stock = stockOf(world)
  const items = g.list.map((m) => stock.item(m.item)).filter((i): i is ItemRec => Boolean(i))
  const practise = () => {
    const from = g.list.find((m) => m.item)
    const o = from && indexOf(world).objective(from.set.objective)
    if (!o) return
    let set = ''
    app.update((w, id) => {
      const s = startSet(w, id, {
        objective: o.id, part: partOf(w, o, packOf(ctx.packs, o), items), way: 'slowly', items: items.map((i) => i.id), now: { iso: app.now().toISOString(), day: ctx.today },
      })
      set = s.set
      return s.world
    })
    app.go({ screen: 'set', set })
  }
  return (
    <details className="about">
      <summary>{`${g.name} (${g.list.length})`}</summary>
      {items.length ? <Button label={`Practise these: ${g.name}`} onClick={practise}>Practise these</Button> : null}
      {g.list.map((m) => <Row key={m.a.id} m={m} />)}
    </details>
  )
}

/** What went wrong in Practice, by subject or by reason, and the subjects whose last mark wasn't Yes. */
export function Mistakes() {
  const app = useApp()
  const { world } = app
  const ix = indexOf(world)
  const [by, setBy] = useState<'subject' | 'reason'>('subject')
  const groups = groupsOf(world, by)
  const wrong = wentWrong(world)
  return (
    <>
      <h1>Mistakes</h1>
      {groups.length ? (
        <div className="row" role="group" aria-label="How to group them">
          <Button pressed={by === 'subject'} onClick={() => setBy('subject')}>By subject</Button>
          <Button pressed={by === 'reason'} onClick={() => setBy('reason')}>By reason</Button>
        </div>
      ) : <p>Nothing here from Practice.</p>}
      {groups.map((g) => <GroupOf key={`${by}/${g.name}`} g={g} />)}
      <section aria-label="What went wrong">
        <h2>What went wrong</h2>
        {wrong.length ? (
          <ul className="plainlist">
            {wrong.map((w) => (
              <li key={w.subject}>
                <button type="button" className="name" onClick={() => app.go({ screen: 'subject', subject: w.subject })}>{ix.name(w.subject)}</button>
                <p className="status">{`${MARK_WORDS[w.mark]}, ${showDay(w.day)}`}</p>
                {w.line ? <p className="text">{w.line}</p> : null}
              </li>
            ))}
          </ul>
        ) : <p>No subject was last marked Partly or Not yet.</p>}
      </section>
    </>
  )
}
