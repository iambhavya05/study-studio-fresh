import { useEffect, useRef, useState } from 'react'
import { dropTyped, setTyped } from '../../../rules/actions'
import { booksOf } from '../../../rules/books'
import { depthOf, firstDepth, lastDepth, pageOne, startsAt, type Entry, type TypedContents } from '../../../rules/books/contents'
import { changeRow, freshRows, joinAbove, rowProblem, savedRows, setFirst, setLast, startHere, takenAway, takesLine, type Row } from '../../../rules/books/rows'
import { modeFor, saveSplit, subjectsOf } from '../../../rules/books/split'
import { openOrder } from '../../../rules/objectives'
import type { World } from '../../../rules/types'
import type { NewId } from '../../../rules/apply'
import { useApp } from '../../context'
import type { Book } from '../../pdf/book'
import { Button, Confirm } from '../../ui'
import { draftBox, readDraft, type SplitDraft } from './draft'
import { SplitRow, type RowActions } from './SplitRow'
import { TypeContents } from './TypeContents'
import { WhereTo } from './WhereTo'

/** before: what happens together with the save, such as taking the place of the old file. keep: rows that aren't saved yet are kept if the app is closed. */
export interface EditorProps {
  file: string; book: Book; contents: Entry[]; labels?: string[]; note?: string; keep: boolean
  before?: () => Promise<((world: World, newId: NewId) => World) | string>; onSaved: (said: string) => void
}

function firstDraft(world: World, file: string, contents: Entry[], pages: number): SplitDraft {
  const books = booksOf(world)
  const saved = savedRows(world, file, pages)
  const plain = { dirty: false, next: 1 }
  if (saved.length) return { ...plain, rows: saved, depth: depthOf(contents, books.pieces(file).map((p) => p.first)), leftOut: 0 }
  const depth = firstDepth(contents)
  const { starts, leftOut } = startsAt(contents, depth)
  return { ...plain, depth, leftOut, rows: freshRows(world, file, starts.length ? starts : [{ name: books.name(file), page: 1, inside: [] }], pages) }
}

/** "Where does each piece start?" Nothing is saved until "Save the split". */
export function SplitEditor({ file, book, contents, labels, note, keep, before, onSaved }: EditorProps) {
  const app = useApp()
  const { world, ctx } = app
  const box = draftBox(file)
  const [d, setD] = useState<SplitDraft>(() => (keep ? readDraft(world.settings.typed?.[box]) : undefined) ?? firstDraft(world, file, contents, book.pages))
  const [typing, setTyping] = useState(false)
  /** What to do once the person has said yes: make the rows again, or save although pieces go. */
  const [again, setAgain] = useState<(() => void) | null>(null)
  const [taking, setTaking] = useState(0)
  const [checked, setChecked] = useState(false)
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)
  const now = useRef(d)
  now.current = d
  // Rows that were changed and not saved yet are kept, whole, each time they change.
  useEffect(() => { if (keep && d.dirty) app.update((w) => setTyped(w, box, JSON.stringify(d))) }, [d]) // eslint-disable-line react-hooks/exhaustive-deps

  const place = d.place && world.records[d.place] ? d.place : openOrder(world, ctx.today)[0]?.id ?? Object.values(world.records).find((r) => r.t === 'objective')?.id
  const mode = d.mode ?? modeFor(world, place)
  const found = subjectsOf(world, d.rows, mode)
  const edit = (fn: (rows: Row[]) => Row[]) => setD((x) => ({ ...x, dirty: true, rows: fn(x.rows) }))
  const act: RowActions = {
    change: (key, patch) => edit((rows) => changeRow(rows, key, patch)),
    first: (key, text) => edit((rows) => setFirst(rows, key, text)),
    last: (key, text) => edit((rows) => setLast(rows, key, text)),
    start: (key, page) => setD((x) => ({ ...x, dirty: true, next: x.next + 1, rows: startHere(x.rows, key, page, `more-${x.next}`) })),
    join: (key) => edit((rows) => joinAbove(rows, key)),
  }
  /** Makes the rows again. If something was changed here, it asks first. */
  const remake = (make: (x: SplitDraft) => Partial<SplitDraft>) => {
    const go = () => {
      if (keep) app.update((w) => dropTyped(w, box))
      setD((x) => ({ ...x, problems: undefined, ...make(x), dirty: false }))
      setChecked(false)
      setAgain(null)
      setTyping(false)
    }
    if (now.current.dirty) setAgain(() => go)
    else go()
  }
  const goTo = (depth: number) => remake(() => {
    const { starts, leftOut } = startsAt(contents, depth)
    return { depth, leftOut, printed: undefined, rows: freshRows(world, file, starts, book.pages) }
  })
  const fromTyped = (read: TypedContents, one: number) => remake(() => ({
    leftOut: 0, problems: read.problems, rows: freshRows(world, file, read.starts, book.pages),
    // The PDF's own page numbers stay in use where they say the same.
    printed: labels && !booksOf(world).printed(file) && pageOne(booksOf(world), file, labels) === one && labels.some((l) => l.trim() === '1') ? undefined : one,
  }))

  const save = async () => {
    setBusy(true)
    setTaking(0)
    try {
      const first = await before?.()
      if (typeof first === 'string') return setWhy(first)
      let said = ''
      app.update((w, id) => {
        const r = saveSplit(first ? first(w, id) : w, id, { file, rows: d.rows, mode, place, printed: d.printed })
        said = r.said
        return dropTyped(dropTyped(r.world, box), `contents/${file}/`)
      })
      onSaved(said)
    } finally {
      setBusy(false)
    }
  }
  const trySave = () => {
    const wrong = d.rows.find((r) => rowProblem(r, book.pages))
    setChecked(true)
    setWhy(wrong ? 'A piece still needs something. It says what under it.' : '')
    if (wrong) return document.getElementById(`row-${wrong.key}`)?.scrollIntoView?.({ block: 'center' })
    const gone = takenAway(world, file, d.rows).length
    if (gone) setTaking(gone)
    else void save()
  }

  const start = firstDepth(contents)
  const waiting = [...found.values()].some((f) => f.is === 'new') || d.rows.some((r) => r.on && r.subject === undefined && found.get(r.key)?.is === 'none')
  return (
    <>
      <h1>Where does each piece start?</h1>
      {note ? <p role="status">{note}</p> : null}
      {d.leftOut ? <p>{d.leftOut === 1 ? "1 entry in the contents list leads to no page, so it was left out." : `${d.leftOut} entries in the contents list lead to no page, so they were left out.`}</p> : null}
      {again ? <Confirm question="This starts the rows again. What you changed here goes." yes="Start again" no="Go back" onYes={again} onNo={() => setAgain(null)} />
        : typing ? <TypeContents file={file} pages={book.pages} start={pageOne(booksOf(world), file, labels)} onMake={fromTyped} onClose={() => setTyping(false)} /> : (
        <div className="row">
          {contents.length && d.depth < lastDepth(contents) ? <Button small onClick={() => goTo(Math.max(d.depth + 1, start))}>Smaller pieces</Button> : null}
          {d.depth > start ? <Button small onClick={() => goTo(d.depth - 1)}>Bigger pieces</Button> : null}
          <Button small onClick={() => setTyping(true)}>Type the contents</Button>
        </div>
      )}
      {d.problems?.length ? <ul className="problems">{d.problems.map((p) => <li key={p.line}>{`Line ${p.line}: ${p.text}`}</li>)}</ul> : null}
      {place && waiting ? <WhereTo place={place} mode={mode} onPlace={(p) => setD((x) => ({ ...x, place: p }))} onMode={(m) => setD((x) => ({ ...x, mode: m }))} /> : null}
      <ol className="plainlist">{d.rows.map((r, i) => <SplitRow key={r.key} row={r} no={i + 1} book={book} found={found.get(r.key) ?? { is: 'none' }} act={act} checked={checked} />)}</ol>
      {why ? <p role="alert">{why}</p> : null}
      {taking ? <Confirm question={takesLine(taking)} yes="Save it" no="Go back" onYes={() => { void save() }} onNo={() => setTaking(0)} />
        : <Button main disabled={busy || !d.rows.length} onClick={trySave}>Save the split</Button>}
    </>
  )
}
