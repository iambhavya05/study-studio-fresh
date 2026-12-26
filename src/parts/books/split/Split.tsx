import { useEffect, useState } from 'react'
import { booksOf } from '../../../rules/books'
import type { Entry } from '../../../rules/books/contents'
import { swapFile } from '../../../rules/books/files'
import type { FileRec } from '../../../rules/books/types'
import { useApp } from '../../context'
import type { Book } from '../../pdf/book'
import { Button } from '../../ui'
import { OpenFile } from '../OpenFile'
import { NO_ROOM } from '../useAddFile'
import { SplitEditor } from './SplitEditor'

/** Reads the contents list first, then shows the rows. */
function WithContents({ file, book, onSaved }: { file: FileRec; book: Book; onSaved: (said: string) => void }) {
  const app = useApp()
  const { shelf, store } = app
  const [read, setRead] = useState<{ book: Book; contents: Entry[]; labels?: string[] } | null>(null)
  useEffect(() => {
    let live = true
    Promise.all([book.contents().catch(() => []), book.labels().catch(() => undefined)]).then(([contents, labels]) => { if (live) setRead({ book, contents, labels }) })
    return () => { live = false }
  }, [book])
  if (!read || read.book !== book) return <p role="status">Reading its contents list.</p>
  const swap = shelf.waiting?.book === book ? shelf.waiting : undefined
  if (!swap) return <SplitEditor file={file.id} book={book} contents={read.contents} labels={read.labels} keep onSaved={onSaved} />
  const before = async () => {
    try {
      await store.keep({ ...swap.info, blob: swap.blob })
    } catch {
      return `${NO_ROOM} The old one stays.`
    }
    return (w: Parameters<typeof swapFile>[0], id: Parameters<typeof swapFile>[1]) => swapFile(w, id, file.id, swap.info, swap.book.pages, swap.labels)
  }
  return (
    <SplitEditor file={file.id} book={book} contents={read.contents} labels={read.labels} keep={false} before={before}
      note={`This one has ${book.pages} pages. The old one had ${file.pages}. Check where each piece starts.`}
      onSaved={(said) => { shelf.forget(); onSaved(said) }} />
  )
}

/** The split of one PDF. It has an address of its own, so the phone's Back button leaves it. */
export function Split({ file: id }: { file: string }) {
  const app = useApp()
  const [said, setSaid] = useState('')
  const file = booksOf(app.world).file(id)
  const back = () => app.go({ screen: 'map' })
  if (!file || file.kind !== 'pdf') {
    return (
      <section>
        <p>This file isn't here any more.</p>
        <Button main onClick={back}>Map</Button>
      </section>
    )
  }
  if (said) {
    return (
      <section aria-label="The split">
        <h1>{booksOf(app.world).name(id)}</h1>
        <p role="status">{said}</p>
        <div className="row">
          <Button main onClick={back}>Back to books and files</Button>
          <Button onClick={() => setSaid('')}>Split</Button>
        </div>
      </section>
    )
  }
  const { waiting } = app.shelf
  return (
    <section aria-label="The split">
      <Button small onClick={() => { app.shelf.forget(); back() }}>Back to books and files</Button>
      <p>{booksOf(app.world).name(id)}</p>
      {waiting?.file === id ? <WithContents file={file} book={waiting.book} onSaved={setSaid} />
        : <OpenFile file={file}>{(book) => <WithContents file={file} book={book} onSaved={setSaid} />}</OpenFile>}
    </section>
  )
}
