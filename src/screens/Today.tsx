import { useState } from 'react'
import { BackupPanel } from '../parts/BackupPanel'
import { useApp } from '../parts/context'
import { Button } from '../parts/ui'
import { chooseFront, openSession, putOff } from '../rules/actions'
import { daysBetween } from '../rules/days'
import { indexOf } from '../rules/index'
import { objectiveLabel, openOrder } from '../rules/objectives'
import { countsFor, recallLine, theoryLine } from '../rules/progress'
import { EXTRA, NOTHING, offer } from '../rules/today'
import { Setup } from './Setup'

function daysLeft(today: string, day?: string): string | null {
  if (!day) return null
  const n = daysBetween(today, day)
  if (n < 0) return null
  return n === 0 ? 'It is today.' : n === 1 ? '1 day left' : `${n} days left`
}

export function Today() {
  const app = useApp()
  const { world, ctx } = app
  const [another, setAnother] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const order = openOrder(world, ctx.today)
  const banner = app.updateReady ? (
    <div className="banner" role="status">
      <p>A new version is ready.</p>
      <Button small onClick={app.applyUpdate}>Update</Button>
    </div>
  ) : null

  if (!order.length || another) {
    return (
      <>
        {banner}
        <Setup onCancel={order.length ? () => setAnother(false) : undefined} onDone={() => setAnother(false)} />
      </>
    )
  }

  const front = order[0]
  const o = offer(world, ctx)
  const counts = countsFor(world, ctx.packs, front)
  const left = daysLeft(ctx.today, front.day)
  const start = (subject: string) => {
    app.update((w, id) => openSession(w, id, ctx, subject).world)
    app.go({ screen: 'subject', subject })
  }

  return (
    <>
      {banner}
      <header className="front">
        <h1>{front.words}</h1>
        {left ? <p>{left}</p> : null}
        {order.length > 1 && !choosing ? <Button small onClick={() => setChoosing(true)}>Put another in front for today</Button> : null}
        {choosing ? (
          <div className="choices" role="group" aria-label="Put another in front for today">
            {order.slice(1).map((x) => (
              <Button key={x.id} onClick={() => { app.update((w) => chooseFront(w, x.id, ctx.today)); setChoosing(false) }}>{objectiveLabel(x)}</Button>
            ))}
          </div>
        ) : null}
      </header>

      <section className="card" aria-label="Today's subject">
        {o.rule === 6 ? (
          <>
            <p>{NOTHING}</p>
            <div className="row">
              <Button main onClick={() => app.go({ screen: 'map', objective: front.id })}>Add subjects</Button>
              <Button onClick={() => setAnother(true)}>Another objective</Button>
            </div>
          </>
        ) : (
          <>
            {o.extra ? <p className="extra">{EXTRA}</p> : null}
            <h2>{indexOf(world).name(o.subject)}</h2>
            <p>{o.reason}</p>
            <div className="row">
              <Button main onClick={() => start(o.subject)}>{o.rule === 1 ? 'Carry on' : 'Start'}</Button>
              <Button onClick={() => app.update((w, id) => putOff(w, id, o.subject, ctx.today))}>Offer another</Button>
            </div>
          </>
        )}
      </section>

      <button type="button" className="counts" onClick={() => app.go({ screen: 'map', objective: front.id })}>
        <span>{theoryLine(counts)}</span>
        <span>Recall: {recallLine(counts)}</span>
      </button>
      {o.rule !== 6 ? <Button onClick={() => setAnother(true)}>Another objective</Button> : null}
      <BackupPanel />
      <p className="quiet">This device only. Your phone and computer don't share anything yet.</p>
    </>
  )
}
