import { useState } from 'react'
import { accept, connectLater, dropLater, sideTrips, suggestions } from '../../rules/connect'
import { indexOf } from '../../rules/index'
import { returnsOf } from '../../rules/practice/returns'
import { THEORY_WORDS, viewOf } from '../../rules/progress'
import { returnState, stateLabel } from '../../rules/returns'
import { serveLine, whyOf } from '../../rules/serve'
import type { LaterRec, ObjectiveRec } from '../../rules/types'
import { linksLine } from '../../rules/words'
import { useApp, useIsTyped } from '../context'
import { Button, Confirm } from '../ui'
import { Connect } from './Connect'
import { Suggested } from './Tidy'

/** What an AI suggested and the person hasn't accepted yet. It counts in nothing. */
export function SuggestedList() {
  const app = useApp()
  const { world } = app
  const ix = indexOf(world)
  const list = suggestions(world)
  if (!list.length) return null
  const place = (id: string) => {
    const c = ix.everyFrom(id).find((x) => x.type === 'part') ?? ix.everyFrom(id)[0] ?? ix.everyTo(id)[0]
    if (!c) return ''
    const other = c.from === id ? c.to : c.from
    const name = ix.objective(other)?.words ?? ix.name(other)
    return c.type === 'part' ? `Part of ${name}.` : c.type === 'before' ? `Needed before ${name}.` : `Related to ${name}.`
  }
  return (
    <section aria-label="Suggested">
      <h2>Suggested</h2>
      <p>These came from an AI. They count in nothing until you accept them.</p>
      <Button onClick={() => app.update((w, id) => accept(w, id, suggestions(w)))}>Accept all</Button>
      <ul className="plainlist">
        {list.map((id) => (
          <li key={id} className="maprow">
            <button type="button" className="name" onClick={() => app.go({ screen: 'subject', subject: id })}>{ix.name(id)}</button>
            <p className="status">{[place(id), whyOf(world, id)].filter(Boolean).join(' ')}</p>
            <Suggested id={id} stay />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Subjects that serve no objective. They can be studied, and come back, like any other. */
export function SideTrips({ objective }: { objective?: ObjectiveRec }) {
  const app = useApp()
  const { world, ctx } = app
  const list = sideTrips(world)
  if (!list.length) return null
  const ix = indexOf(world)
  const view = viewOf(world, ctx.packs, undefined)
  const from = (id: string) => {
    const line = objective ? serveLine(world, id, objective) : 'Side trip.'
    return line === 'Side trip.' ? linksLine(world, id) || line : line
  }
  return (
    <section aria-label="Side trips">
      <h2>Side trips</h2>
      <ul className="plainlist">
        {list.map((id) => {
          const state = stateLabel(returnState(returnsOf(world, id), false))
          return (
            <li key={id} className="maprow">
              <button type="button" className="name" onClick={() => app.go({ screen: 'subject', subject: id })}>{ix.name(id)}</button>
              <p className="status">{`${from(id)} ${THEORY_WORDS[view.theory(id)]}${state ? `, ${state}` : ''}`}</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Later({ item }: { item: LaterRec }) {
  const app = useApp()
  const box = `later/${item.id}`
  const [doing, setDoing] = useState<'connect' | 'drop' | null>(useIsTyped(box) ? 'connect' : null)
  const from = item.from ? indexOf(app.world).name(item.from) : ''
  return (
    <li className="maprow">
      <p className="wordname">{item.text}</p>
      <p className="status">{from ? `Found in ${from}.` : 'Kept for later.'}</p>
      {doing === 'connect' ? <Connect box={box} name={item.text} subject={indexOf(app.world).find(item.text)} onLink={(w, id, type, other) => connectLater(w, id, item.id, type, other)} onDone={() => setDoing(null)} />
        : doing === 'drop' ? <Confirm question={`Drop ${item.text} from this list?`} yes="Drop it" no="Keep it" onYes={() => app.update((w, id) => dropLater(w, id, item.id))} onNo={() => setDoing(null)} /> : (
          <div className="row">
            <Button small label={`Connect ${item.text}`} onClick={() => setDoing('connect')}>Connect</Button>
            <Button small label={`Drop ${item.text}`} onClick={() => setDoing('drop')}>Drop</Button>
          </div>
        )}
    </li>
  )
}

/** Words that were kept for later. They aren't on the map yet. */
export function ForLater() {
  const list = indexOf(useApp().world).all('later')
  if (!list.length) return null
  return (
    <section aria-label="For later">
      <h2>For later</h2>
      <ul className="plainlist">{list.map((l) => <Later key={l.id} item={l} />)}</ul>
    </section>
  )
}
