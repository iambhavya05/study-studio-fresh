import { useState } from 'react'
import { dropTyped } from '../rules/actions'
import { addFromText, mapLookup } from '../rules/apply'
import { indexOf } from '../rules/index'
import { readMapText, type ReadResult } from '../rules/maptext'
import { useApp, useTyped } from './context'
import { Box, Button } from './ui'

/** "Add subjects" or "Break this down": one name on each line, or an indented outline. */
export function AddText({ target, label, onDone }: { target: string; label: string; onDone?: () => void }) {
  const app = useApp()
  const [text, setText] = useTyped(`add/${target}`)
  const [read, setRead] = useState<ReadResult | null>(null)
  const ix = indexOf(app.world)
  const isSubject = ix.isSubject(target)
  const check = () => setRead(readMapText(text, { map: mapLookup(app.world), target: isSubject ? target : undefined }))
  const add = () => {
    app.update((w, id) => dropTyped(addFromText(w, id, text, target), `add/${target}`))
    setRead(null)
    onDone?.()
  }
  const fresh = read?.subjects.filter((s) => !s.existing) ?? []
  // On the map already, and at one end of a connection: on a line of its own, or only named after a key.
  const ends = read?.connections.flatMap((c) => [c.from, c.to ?? '']) ?? []
  const known = [...new Set(ends)].filter((ref) => ref.startsWith('@')).map((ref) => ix.name(ref.slice(1)))
  return (
    <div className="addtext" role="group" aria-label={label}>
      <Box label={label} hint="One name on each line, or an indented outline." value={text} onChange={(v) => { setText(v); setRead(null) }} lines={6} />
      {!read ? <Button onClick={check}>Check</Button> : (
        <div className="preview">
          <p>{fresh.length ? `New: ${fresh.map((s) => s.name).join(', ')}.` : 'Nothing new.'}</p>
          {known.length ? <p>{`Already on the map, and will be connected: ${known.join(', ')}.`}</p> : null}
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
    </div>
  )
}
