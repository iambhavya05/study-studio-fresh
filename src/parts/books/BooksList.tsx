import { useEffect, useState } from 'react'
import { booksOf } from '../../rules/books'
import { useApp } from '../context'
import { FileRow } from './FileRow'
import { PickFile } from './PickFile'
import { useAddFile } from './useAddFile'

/** "Books and files" on the Map: every file, and "Add a PDF". */
export function BooksList() {
  const app = useApp()
  const add = useAddFile()
  const [open, setOpen] = useState('')
  const [said, setSaid] = useState('')
  const [adding, setAdding] = useState('')
  const books = booksOf(app.world)
  // Once a new PDF has opened, its split comes next.
  const pages = adding ? books.file(adding)?.pages : undefined
  useEffect(() => { if (pages) app.go({ screen: 'map', split: adding }) }, [pages]) // eslint-disable-line react-hooks/exhaustive-deps
  const show = (id: string) => {
    setOpen(id)
    setTimeout(() => document.getElementById(`file-${id}`)?.scrollIntoView?.({ block: 'center' }), 0)
  }
  return (
    <section aria-label="Books and files">
      <h2>Books and files</h2>
      {books.files.length ? (
        <ul className="plainlist">{books.files.map((f) => <FileRow key={f.id} file={f} open={open === f.id} onOpen={() => setOpen(open === f.id ? '' : f.id)} />)}</ul>
      ) : <p>Bring in a book or your notes as a PDF, and read them here.</p>}
      {said ? <p role="status">{said}</p> : null}
      <PickFile label="Add a PDF" kind="pdf" onFile={async (chosen) => {
        setSaid('')
        const r = await add(chosen, 'pdf')
        if ('why' in r) return setSaid(r.why)
        if (r.how === 'here') setSaid('You already have this one.')
        if (r.how !== 'back') show(r.file)
        if (r.how === 'new') setAdding(r.file)
      }} />
    </section>
  )
}
