import { useState } from 'react'
import { booksOf } from '../../rules/books'
import { pieceFileName } from '../../rules/books/reading'
import type { FileRec, PieceRec } from '../../rules/books/types'
import { indexOf } from '../../rules/index'
import { PDF } from '../../storage/files'
import { useApp } from '../context'
import type { Book } from '../pdf/book'
import { Button } from '../ui'
import { pieceLine, ReadButton } from './Pages'

/** Gives the person a file, by way of the phone's own downloads. */
function download(made: Uint8Array, name: string): void {
  const url = URL.createObjectURL(new Blob([made as Uint8Array<ArrayBuffer>], { type: PDF }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  // A phone may ask where to put the file first, so its address stays good for a while.
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/** The saved pieces of a PDF, each with "Read" and "Save as its own PDF" while the file can be opened. */
export function PieceList({ file, book }: { file: FileRec; book?: Book }) {
  const app = useApp()
  const { world } = app
  const books = booksOf(world)
  const [busy, setBusy] = useState('')
  const [failed, setFailed] = useState('')
  const save = async (p: PieceRec) => {
    if (!book) return
    setBusy(p.id)
    setFailed('')
    try {
      download(await book.take(p.first, Math.min(p.last, book.pages)), pieceFileName(books, p))
    } catch {
      setFailed(p.id)
    } finally {
      setBusy('')
    }
  }
  return (
    <ul className="plainlist">
      {books.pieces(file.id).map((p) => {
        const s = books.subject(p.id)
        return (
          <li key={p.id}>
            <p>{`${pieceLine(world, p)} ${s ? `On ${indexOf(world).name(s)}.` : 'No subject yet.'}`}</p>
            {book ? (
              <div className="row">
                <ReadButton piece={p} onRead={() => app.go({ screen: 'map', read: p.id })} />
                <Button small disabled={busy !== ''} label={`Save as its own PDF: ${p.name}`} onClick={() => { void save(p) }}>{busy === p.id ? 'Making it.' : 'Save as its own PDF'}</Button>
              </div>
            ) : null}
            {failed === p.id ? <p role="alert">This PDF couldn't be made. Try it on a computer.</p> : null}
          </li>
        )
      })}
    </ul>
  )
}
