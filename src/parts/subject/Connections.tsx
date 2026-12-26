import { useState } from 'react'
import { connect, ownLink, removeLink } from '../../rules/connect'
import { indexOf } from '../../rules/index'
import { objectiveLabel } from '../../rules/objectives'
import type { ConnectionType } from '../../rules/types'
import { AddText } from '../AddText'
import { useApp, useIsTyped } from '../context'
import { Button, Confirm } from '../ui'
import { Connect } from './Connect'

const ROWS: { title: string; type: ConnectionType; up: boolean[] }[] = [
  { title: 'Part of', type: 'part', up: [true] }, { title: 'Parts', type: 'part', up: [false] }, { title: 'Needed before this', type: 'before', up: [false] },
  { title: 'Needed for', type: 'before', up: [true] }, { title: 'Related to', type: 'related', up: [true, false] },
]

/** A subject's connections in large rows. One that the person added can be removed. */
export function Connections({ id }: { id: string }) {
  const app = useApp()
  const { world } = app
  const ix = indexOf(world)
  const [breaking, setBreaking] = useState(useIsTyped(`add/${id}`))
  const [connecting, setConnecting] = useState(useIsTyped(`connect/${id}`))
  const [removing, setRemoving] = useState('')
  const name = (x: string) => { const o = ix.objective(x); return o ? objectiveLabel(o) : ix.name(x) }
  return (
    <section aria-label="Connections">
      <h2>Connections</h2>
      {ROWS.map(({ title, type, up }) => {
        const list = [...new Set(up.flatMap((u) => (u ? ix.everyFrom(id).filter((c) => c.type === type).map((c) => c.to) : ix.everyTo(id).filter((c) => c.type === type).map((c) => c.from))))]
        return list.length ? (
          <div className="conn" key={title}>
            <h3>{title}</h3>
            <ul>
              {list.map((x) => {
                const own = up.map((u) => (u ? ownLink(world, type, id, x) : ownLink(world, type, x, id))).find(Boolean)
                return (
                  <li key={x}>
                    <div className="connrow">
                      <button type="button" className="name" onClick={() => app.go(ix.objective(x) ? { screen: 'map', objective: x } : { screen: 'subject', subject: x })}>{name(x)}</button>
                      {ix.isSuggested(x) ? <span className="label">Suggested</span> : null}
                      {own && removing !== own.id ? <Button small label={`Remove the connection to ${name(x)}`} onClick={() => setRemoving(own.id)}>Remove</Button> : null}
                    </div>
                    {own && removing === own.id ? (
                      <Confirm question={`Take away this connection between ${ix.name(id)} and ${name(x)}? Both stay on your map.`} yes="Take it away" no="Keep it"
                        onYes={() => { app.update((w, nid) => removeLink(w, nid, own.id)); setRemoving('') }} onNo={() => setRemoving('')} />
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null
      })}
      {connecting ? <Connect box={`connect/${id}`} name={ix.name(id)} subject={id} onLink={(w, nid, type, other) => connect(w, nid, id, type, other)} onDone={() => setConnecting(false)} />
        : <Button onClick={() => setConnecting(true)}>Connect</Button>}
      {breaking ? <AddText target={id} label="Break this down" onDone={() => setBreaking(false)} /> : <Button onClick={() => setBreaking(true)}>Break this down</Button>}
    </section>
  )
}
