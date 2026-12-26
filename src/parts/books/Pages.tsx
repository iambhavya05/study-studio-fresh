import { useEffect, useState } from 'react'
import { booksOf, fromLine } from '../../rules/books'
import { wholeOnSubject } from '../../rules/books/files'
import type { FileRec } from '../../rules/books/types'
import { useApp } from '../context'
import { useBook } from '../pdf/useBook'
import { CANT_OPEN, Password } from './OpenFile'
import { PickFile } from './PickFile'
import { useAddFile } from './useAddFile'

/** Opens a PDF that was just added here, to see how many pages it has. Then it's one piece on this subject. */
function MakePiece({ file, subject, onDone }: { file: FileRec; subject: string; onDone: (said: string) => void }) {
  const app = useApp()
  const now = useBook(file)
  const pages = now.is === 'open' ? now.book.pages : 0
  useEffect(() => {
    if (now.is === 'broken') onDone(CANT_OPEN)
    if (!pages) return
    app.update((w, id) => wholeOnSubject(w, id, file.id, subject))
    onDone('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now.is, pages])
  if (now.is === 'locked') return <Password name={booksOf(app.world).name(file.id)} wrong={now.wrong} onGive={now.unlock} />
  return <p role="status">Opening it.</p>
}

/** "Pages": the pieces on a subject, and "Add a PDF". */
export function Pages({ subject }: { subject: string }) {
  const app = useApp()
  const add = useAddFile()
  const [said, setSaid] = useState('')
  const [adding, setAdding] = useState('')
  const books = booksOf(app.world)
  const list = books.piecesOn(subject)
  const file = adding ? books.file(adding) : undefined
  return (
    <section aria-label="Pages">
      <h2>Pages</h2>
      {list.length ? <ul className="plainlist">{list.map((p) => <li key={p.id}><p>{`${p.name}. ${fromLine(books, p.file, p.first, p.last)}.`}</p></li>)}</ul> : null}
      {file ? <MakePiece file={file} subject={subject} onDone={(s) => { setAdding(''); setSaid(s) }} /> : null}
      {said ? <p role="status">{said}</p> : null}
      <PickFile label="Add a PDF" kind="pdf" onFile={async (chosen) => {
        setSaid('')
        const r = await add(chosen, 'pdf')
        if ('why' in r) setSaid(r.why)
        else if (r.how !== 'back') setAdding(r.file)
      }} />
    </section>
  )
}
