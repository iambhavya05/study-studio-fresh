import { useState, type ReactNode } from 'react'
import { addAiNote, addLink, checkAiNote, dropTyped, setNotes, startTheory } from '../rules/actions'
import { followAll, underKeepReturning, underOf } from '../rules/graph'
import { indexOf } from '../rules/index'
import { aiText } from '../rules/serve'
import type { ObjectiveRec, Pack, World } from '../rules/types'
import { Pictures } from './books/Pictures'
import { useApp, useTyped } from './context'
import { Box, Button } from './ui'
import { useWords, type Text } from './words/TapText'

/** A pack's web links on their subject and on everything under it, then the person's own links. */
export function linksFor(world: World, packs: Pack[], subject: string): { url: string; title: string }[] {
  const ix = indexOf(world)
  const picked = new Set(ix.all('objective').map((o) => o.pack))
  const out: { url: string; title: string }[] = []
  for (const p of packs) {
    if (!picked.has(p.id)) continue
    for (const l of p.webLinks ?? []) {
      const at = ix.find(l.subject)
      if (at && (at === subject || underOf(ix, at, followAll).includes(subject)) && !out.some((x) => x.url === l.url)) out.push(l)
    }
  }
  return [...out, ...ix.links(subject).map((l) => ({ url: l.url, title: l.title || l.url }))]
}

export const hasNotes = (world: World, subject: string) =>
  Boolean(indexOf(world).note(subject)?.text.trim()) || indexOf(world).aiNotes(subject).length > 0

/**
 * "Copy a question for any AI": copies the text, then takes the answer into the notes.
 * An answer that's in the box and not added yet stays on the screen, even where the button no longer belongs.
 */
export function AiHelp({ subject, objective, button = true }: { subject: string; objective?: ObjectiveRec; button?: boolean }) {
  const app = useApp()
  const [shown, setShown] = useState<'no' | 'copied' | 'by hand'>('no')
  const [answer, setAnswer] = useTyped(`ai/${subject}`)
  if (underKeepReturning(app.world, app.ctx.packs).has(subject) || (!button && !answer)) return null
  const text = aiText(app.world, app.ctx, subject, objective)
  const copy = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('No clipboard')
      await navigator.clipboard.writeText(text)
      setShown('copied')
    } catch {
      setShown('by hand')
    }
  }
  return (
    <div className="ai">
      {button ? <Button small onClick={copy}>Copy a question for any AI</Button> : null}
      {shown === 'no' && !answer ? null : (
        <div role="group" aria-label="A question for any AI">
          {shown === 'copied' ? <p role="status">Copied. Paste it into any AI chat, then paste its answer here.</p> : null}
          {shown === 'by hand' ? (
            <>
              <p>This device won't let the app copy. Copy this text by hand, paste it into any AI chat, then paste its answer here.</p>
              <textarea readOnly value={text} rows={6} aria-label="The question for any AI" />
            </>
          ) : null}
          <Box label="The AI's answer" value={answer} onChange={setAnswer} lines={6} />
          <Button onClick={() => {
            if (!answer.trim()) return
            app.update((w, id) => dropTyped(addAiNote(w, id, subject, answer.trim(), app.ctx.today), `ai/${subject}`))
            setShown('no')
          }}>Add to my notes</Button>
        </div>
      )}
    </div>
  )
}

/** A web address as people type it: without https:// it still goes to the web. Anything else isn't one. */
function webAddress(text: string): string | undefined {
  const address = /^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`
  return /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(address) ? address : undefined
}

/** Adds the person's own link to a subject. */
function AddLink({ subject }: { subject: string }) {
  const app = useApp()
  const [url, setUrl] = useTyped(`link/${subject}/address`)
  const [title, setTitle] = useTyped(`link/${subject}/name`)
  const [wrong, setWrong] = useState(false)
  const add = () => {
    const address = webAddress(url)
    setWrong(!address)
    if (address) app.update((w, id) => dropTyped(addLink(w, id, subject, address, title.trim()), `link/${subject}/`))
  }
  return (
    <div className="addlink" role="group" aria-label="Add a link">
      <Box label="Link address" type="url" value={url} onChange={setUrl} />
      {wrong ? <p role="alert">This isn't a web address, so it wasn't added.</p> : null}
      <Box label="Link name" value={title} onChange={setTitle} />
      <Button small onClick={add}>Add link</Button>
    </div>
  )
}

/** The notes: text until "Edit" is tapped, because any word of it can be opened. With nothing in them yet, the box is there at once. */
function Notes({ subject, show }: { subject: string; show: (text: Text) => ReactNode }) {
  const app = useApp()
  const text = indexOf(app.world).note(subject)?.text ?? ''
  const [editing, setEditing] = useState(!text.trim())
  if (!editing && text.trim()) {
    return (
      <div className="mynotes" role="group" aria-label="Notes">
        <h3>Notes</h3>
        {show({ key: 'notes', text })}
        <Button small label="Edit the notes" onClick={() => setEditing(true)}>Edit</Button>
      </div>
    )
  }
  return (
    <>
      <Box label="Notes" value={text} lines={6} onChange={(v) => { setEditing(true); app.update((w, id) => setNotes(w, id, subject, v, app.ctx.today)) }} />
      {text.trim() ? <Button small onClick={() => setEditing(false)}>Done editing</Button> : null}
    </>
  )
}

/** Notes and links. Adding to the notes or opening a link gives the theory a start day. */
export function NotesPanel({ subject, addLinks = false }: { subject: string; addLinks?: boolean }) {
  const app = useApp()
  const { world, ctx } = app
  const ix = indexOf(world)
  const links = linksFor(world, ctx.packs, subject)
  const answers = ix.aiNotes(subject)
  const { show, box } = useWords(subject, [{ key: 'notes', text: ix.note(subject)?.text ?? '' }, ...answers.map((n) => ({ key: n.id, text: n.text }))])
  return (
    <div className="notes">
      <Notes subject={subject} show={show} />
      {answers.map((n) => (
        <div className="ainote" key={n.id}>
          <p className="ailabel">{n.checked ? 'From an AI. Checked by me.' : 'From an AI. Not checked.'}</p>
          {!n.checked ? <Button small onClick={() => app.update((w, id) => checkAiNote(w, id, n.id))}>I've checked this</Button> : null}
          {show({ key: n.id, text: n.text })}
        </div>
      ))}
      {box}
      <Pictures subject={subject} />
      {links.length ? (
        <ul className="links">
          {links.map((l) => (
            <li key={l.url}>
              <a href={l.url} target="_blank" rel="noopener noreferrer" onClick={() => app.update((w, id) => startTheory(w, id, subject, ctx.today))}>{l.title}</a>
            </li>
          ))}
        </ul>
      ) : null}
      {addLinks ? <AddLink subject={subject} /> : null}
    </div>
  )
}
