import { useState, type ReactElement } from 'react'
import { toggleDone, tickAll } from '../rules/actions'
import { readingAt } from '../rules/books/reading'
import { paperBy, underKeepReturning } from '../rules/graph'
import { packOf } from '../rules/objectives'
import { returnsOf } from '../rules/practice/returns'
import { rowCounts, THEORY_WORDS, tickable, viewOf, type View } from '../rules/progress'
import { returnState, stateLabel } from '../rules/returns'
import type { ObjectiveRec } from '../rules/types'
import { useApp } from './context'
import { Button, Confirm } from './ui'

/** "Tick all": asks in the page first, then ticks the smallest subjects inside that can be Done. */
export function TickAll({ view, id }: { view: View; id: string }) {
  const app = useApp()
  const [asking, setAsking] = useState(false)
  const list = tickable(view, id)
  if (!list.length) return null
  if (!asking) return <Button small label={`Tick all in ${view.ix.name(id)}`} onClick={() => setAsking(true)}>Tick all</Button>
  return (
    <Confirm
      question={`Mark the theory of ${list.length} ${list.length === 1 ? 'subject' : 'subjects'} as done?`}
      yes={list.length === 1 ? 'Mark it done' : 'Mark them done'} no="Go back"
      onYes={() => { app.update((w, nid) => tickAll(w, nid, list, app.ctx.today)); setAsking(false) }}
      onNo={() => setAsking(false)}
    />
  )
}

/** The objective's subjects as an indented list with large rows, open to the second level at first. */
export function Outline({ objective }: { objective: ObjectiveRec }) {
  const app = useApp()
  const { world, ctx } = app
  const view = viewOf(world, ctx.packs, objective)
  const pack = packOf(ctx.packs, objective)
  const kr = underKeepReturning(world, ctx.packs)
  const [open, setOpen] = useState<Record<string, boolean>>({})

  const label = (id: string, parent: string) => {
    if (!pack) return null
    const c = view.ix.from(id).find((x) => x.type === 'part' && x.to === parent && x.by === paperBy(objective))
    const l = c?.source ? pack.sources[c.source]?.label : undefined
    return l && l !== 'official' ? <span className="label">{l}</span> : null
  }

  const row = (id: string, parent: string, depth: number, path: string[]): ReactElement => {
    const key = [...path, id].join('/')
    const parts = view.parts(id).filter((p) => !path.includes(p))
    const name = view.ix.name(id)
    const done = Boolean(view.ix.theory(id).done)
    const tickBox = (parts.length === 0 && view.canBeDone(id)) || (parts.length > 0 && done)
    const expanded = open[key] ?? depth === 0
    const state = stateLabel(returnState(returnsOf(world, id), kr.has(id)))
    const at = readingAt(world, id)
    const status = parts.length
      ? `${done ? 'Theory done. ' : ''}${rowCounts(view, id)}`
      : `${THEORY_WORDS[view.theory(id)]}${view.theory(id) === 'reading' && at ? `, ${at}` : ''}${state ? `, ${state}` : ''}`
    return (
      <li key={key}>
        <div className="rowline">
          {tickBox ? (
            <label className="tickwrap">
              <input type="checkbox" className="tickbox" aria-label={`Theory done: ${name}`}
                checked={parts.length ? done : view.theory(id) === 'done'}
                onChange={() => app.update((w, nid) => toggleDone(w, nid, id, ctx.today))} />
            </label>
          ) : null}
          <button type="button" className="name" onClick={() => app.go({ screen: 'subject', subject: id })}>{name}</button>
          {label(id, parent)}
          {parts.length ? (
            <button type="button" className="fold" aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} the parts of ${name}`}
              onClick={() => setOpen({ ...open, [key]: !expanded })}>{expanded ? '\u2212' : '+'}</button>
          ) : null}
        </div>
        <p className="status">{status}</p>
        {parts.length ? <TickAll view={view} id={id} /> : null}
        {parts.length && expanded ? <ul>{parts.map((p) => row(p, id, depth + 1, [...path, id]))}</ul> : null}
      </li>
    )
  }

  return <ul className="outline">{view.parts(objective.id).map((id) => row(id, objective.id, 0, []))}</ul>
}
