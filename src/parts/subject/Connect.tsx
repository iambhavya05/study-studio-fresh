import { useState } from 'react'
import { dropTyped } from '../../rules/actions'
import { addOtherName, linkProblem, matches, type Link } from '../../rules/connect'
import { indexOf } from '../../rules/index'
import { join, joinLine, joinProblem } from '../../rules/join'
import type { NewId } from '../../rules/apply'
import type { World } from '../../rules/types'
import { useApp, useTyped } from '../context'
import { Box, Button, Confirm } from '../ui'

export const LINKS: { type: Link; says: string }[] = [{ type: 'part', says: 'Part of' }, { type: 'before', says: 'Needed before this' }, { type: 'related', says: 'Related to' }]

/**
 * "Connect": a name, with matches from the map as it's typed, then how the two belong together.
 * subject: the one on the screen, or nothing for a word that isn't on the map yet.
 */
export function Connect({ box, name, subject, onLink, onDone }: {
  box: string; name: string; subject?: string; onLink: (world: World, id: NewId, type: Link, other: string) => World; onDone: () => void
}) {
  const app = useApp()
  const { world, ctx } = app
  const [text, setText] = useTyped(box)
  const [why, setWhy] = useState('')
  const [joining, setJoining] = useState('')
  const ix = indexOf(world)
  const list = matches(world, text, subject)
  const exact = ix.find(text)
  const end = (fn: (w: World, id: NewId) => World) => {
    app.update((w, id) => dropTyped(fn(w, id), box))
    onDone()
  }
  const link = (type: Link) => {
    const problem = linkProblem(world, subject, type, text)
    if (problem) return setWhy(problem)
    end((w, id) => onLink(w, id, type, text))
  }
  const same = () => {
    if (!subject) return
    if (!text.trim()) return setWhy('Type a name first.')
    if (!exact) return end((w, id) => addOtherName(w, id, subject, text))
    const problem = joinProblem(world, subject, exact)
    if (problem) return setWhy(problem)
    setJoining(exact)
  }
  return (
    <div className="confirm" role="group" aria-label={`Connect ${name}`}>
      <Box label={`Connect ${name} to`} hint="Type a name, or choose one from your map." value={text} onChange={(v) => { setText(v); setWhy(''); setJoining('') }} />
      {list.length && !(exact && list.length === 1) ? (
        <div className="row" role="group" aria-label="On your map">
          {list.map((id) => <Button key={id} small onClick={() => { setText(ix.name(id)); setWhy('') }}>{ix.name(id)}</Button>)}
        </div>
      ) : null}
      {text.trim() && !exact ? <p>{`${text.trim()} isn't on your map yet, so it will be added.`}</p> : null}
      {why ? <p role="alert">{why}</p> : null}
      {joining && subject ? (
        <Confirm question={joinLine(world, subject, joining)} yes="Make them one" no="Go back" onYes={() => end((w, id) => join(w, id, ctx.packs, subject, joining))} onNo={() => setJoining('')} />
      ) : (
        <div className="row" role="group" aria-label={`How ${name} is connected`}>
          {LINKS.map((l) => <Button key={l.type} onClick={() => link(l.type)}>{l.says}</Button>)}
          {subject ? <Button onClick={same}>Same as</Button> : null}
          <Button small onClick={() => { app.update((w) => dropTyped(w, box)); onDone() }}>Go back</Button>
        </div>
      )}
    </div>
  )
}
