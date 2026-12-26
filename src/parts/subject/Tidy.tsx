import { useState } from 'react'
import { dropTyped } from '../../rules/actions'
import { accept, lastOpened, rename, renameProblem } from '../../rules/connect'
import { indexOf } from '../../rules/index'
import { isFromPack, removeSubject, removeSubjectLine } from '../../rules/remove'
import { useApp, useIsTyped, useTyped } from '../context'
import { Box, Button, Confirm } from '../ui'

/** "Rename" and "Remove", at the end of the Subject screen. What came from a pack can't be removed. */
export function Tidy({ id }: { id: string }) {
  const app = useApp()
  const { world } = app
  const box = `rename/${id}`
  const [renaming, setRenaming] = useState(useIsTyped(box))
  const [asking, setAsking] = useState(false)
  const [text, setText] = useTyped(box, indexOf(world).name(id))
  const [why, setWhy] = useState('')
  const end = (save: boolean) => {
    const problem = save ? renameProblem(world, id, text) : undefined
    if (problem) return setWhy(problem)
    app.update((w, nid) => dropTyped(save ? rename(w, nid, id, text) : w, box))
    setWhy('')
    setRenaming(false)
  }
  return (
    <section aria-label="This subject">
      <h2>This subject</h2>
      {renaming ? (
        <div role="group" aria-label="Rename">
          <Box label="Its name" hint="The old name stays as another name." value={text} onChange={(v) => { setText(v); setWhy('') }} />
          {why ? <p role="alert">{why}</p> : null}
          <div className="row">
            <Button onClick={() => end(true)}>Save</Button>
            <Button onClick={() => end(false)}>Go back</Button>
          </div>
        </div>
      ) : asking ? <RemoveSubject id={id} onNo={() => setAsking(false)} /> : (
        <div className="row">
          <Button small onClick={() => setRenaming(true)}>Rename</Button>
          {isFromPack(world, id) ? null : <Button small label="Remove this subject" onClick={() => setAsking(true)}>Remove</Button>}
        </div>
      )}
    </section>
  )
}

/** Asks first, and says what goes with a subject. stay: the screen it's on still makes sense without it. */
export function RemoveSubject({ id, onNo, stay = false }: { id: string; onNo: () => void; stay?: boolean }) {
  const app = useApp()
  const remove = () => {
    if (!stay) app.go({ screen: 'map' }, true)
    app.update((w, nid) => removeSubject(w, nid, id))
  }
  return <Confirm question={removeSubjectLine(app.world, id)} yes="Remove it" no="Keep it" onYes={remove} onNo={onNo} />
}

/** "Suggested", with "Accept" and "Remove". */
export function Suggested({ id, stay }: { id: string; stay?: boolean }) {
  const app = useApp()
  const [asking, setAsking] = useState(false)
  const name = indexOf(app.world).name(id)
  return (
    <div className="suggested">
      <p><span className="label">Suggested</span></p>
      {asking ? <RemoveSubject id={id} stay={stay} onNo={() => setAsking(false)} /> : (
        <div className="row">
          <Button small label={`Accept ${name}`} onClick={() => app.update((w, nid) => accept(w, nid, [id]))}>Accept</Button>
          <Button small label={`Remove ${name}`} onClick={() => setAsking(true)}>Remove</Button>
        </div>
      )}
    </div>
  )
}

/** The way back: the last three subjects opened. */
export function LastOpened({ id }: { id: string }) {
  const app = useApp()
  const list = lastOpened(app.world, id)
  if (!list.length) return null
  return (
    <nav className="lastopened" aria-label="Opened before this">
      {list.map((s) => <Button key={s} small label={`Back to ${indexOf(app.world).name(s)}`} onClick={() => app.go({ screen: 'subject', subject: s })}>{indexOf(app.world).name(s)}</Button>)}
    </nav>
  )
}
