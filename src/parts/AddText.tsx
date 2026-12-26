import { useState } from 'react'
import { dropTyped } from '../rules/actions'
import { addFromText, mapLookup } from '../rules/apply'
import { underKeepReturning } from '../rules/graph'
import { indexOf } from '../rules/index'
import { joinNamed } from '../rules/join'
import { readMapText, type ReadResult } from '../rules/maptext'
import { AnswerPanel } from './AnswerPanel'
import { useApp, useIsTyped, useTyped } from './context'
import { joinKey, JoinTicks } from './JoinTicks'
import { Box, Button } from './ui'

/** "Add subjects" or "Break this down": one name on each line, an indented outline, or a question for any AI and its answer. */
export function AddText({ target, label, onDone }: { target: string; label: string; onDone?: () => void }) {
  const app = useApp()
  const [text, setText] = useTyped(`add/${target}`)
  const [read, setRead] = useState<ReadResult | null>(null)
  // While an AI's answer is being read, that's the only box.
  const [byAi, setByAi] = useState(useIsTyped(`add/${target}/ai`))
  const [joins, setJoins] = useState<ReadonlySet<string>>(new Set())
  const ix = indexOf(app.world)
  const isSubject = ix.isSubject(target)
  const check = () => {
    setJoins(new Set())
    setRead(readMapText(text, { map: mapLookup(app.world), target: isSubject ? target : undefined }))
  }
  const add = () => {
    app.update((w, id) => {
      const added = addFromText(w, id, text, target)
      const joined = (read?.joins ?? []).filter((j) => joins.has(joinKey(j))).reduce((x, j) => joinNamed(x, id, app.ctx.packs, w, j), added)
      return dropTyped(joined, `add/${target}`)
    })
    setRead(null)
    onDone?.()
  }
  const fresh = read?.subjects.filter((s) => !s.existing) ?? []
  // On the map already, and at one end of a connection: on a line of its own, or only named after a key.
  const ends = read?.connections.flatMap((c) => [c.from, c.to ?? '']) ?? []
  const known = [...new Set(ends)].filter((ref) => ref.startsWith('@')).map((ref) => ix.name(ref.slice(1)))
  return (
    <div className="addtext" role="group" aria-label={label}>
      {byAi ? null : <Box label={label} hint="One name on each line, or an indented outline." value={text} onChange={(v) => { setText(v); setRead(null) }} lines={6} />}
      {byAi ? null : !read ? <Button onClick={check}>Check</Button> : (
        <div className="preview">
          <p>{fresh.length ? `New: ${fresh.map((s) => s.name).join(', ')}.` : 'Nothing new.'}</p>
          {known.length ? <p>{`Already on the map, and will be connected: ${known.join(', ')}.`}</p> : null}
          <JoinTicks joins={read.joins} ticks={joins} onTick={(key) => { const next = new Set(joins); if (!next.delete(key)) next.add(key); setJoins(next) }} />
          {read.problems.length ? (
            <ul className="problems">
              {read.problems.map((p, i) => <li key={i}>{`Line ${p.line}: ${p.text}`}</li>)}
            </ul>
          ) : null}
          <div className="row">
            <Button onClick={add}>Add</Button>
            <Button onClick={() => setRead(null)}>Go back</Button>
          </div>
        </div>
      )}
      {/* An AI's news may be old or wrong, so it isn't asked about news. */}
      {underKeepReturning(app.world, app.ctx.packs).has(target) ? null : <AnswerPanel target={target} using={byAi} onUse={setByAi} onDone={() => { setRead(null); onDone?.() }} />}
    </div>
  )
}
