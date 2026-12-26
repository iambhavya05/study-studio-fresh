import { useState } from 'react'
import { NO_WORDS, NO_WORDS_AT_ALL, takeWords } from '../../rules/books/reading'
import type { PieceRec } from '../../rules/books/types'
import { indexOf } from '../../rules/index'
import { useApp } from '../context'
import type { Book } from '../pdf/book'
import { Button } from '../ui'
import { ForSubject } from './ForSubject'

/** "Take the text": the words of this page, or of the whole piece, go under the subject's notes. */
export function TakeText({ piece, page, book, onDone }: { piece: PieceRec; page: number; book: Book; onDone: () => void }) {
  const app = useApp()
  const [said, setSaid] = useState('')
  const [busy, setBusy] = useState(false)
  const take = async (first: number, last: number, subject: string) => {
    setBusy(true)
    setSaid('')
    try {
      const all: string[] = []
      for (let p = first; p <= last; p++) {
        const words = await book.words(p)
        if (words) all.push(words)
      }
      if (!all.length) return setSaid(first === last ? NO_WORDS : NO_WORDS_AT_ALL)
      app.update((w, id) => takeWords(w, id, piece.id, first, last, all.join('\n\n'), app.ctx.today))
      setSaid(`Added to your notes on ${indexOf(app.world).name(subject)}.`)
    } catch {
      setSaid("The words couldn't be read.")
    } finally {
      setBusy(false)
    }
  }
  const last = Math.min(piece.last, book.pages)
  return (
    <div className="confirm" role="group" aria-label="Take the text">
      <ForSubject piece={piece}>{(subject) => (
        <div className="row">
          <Button disabled={busy} onClick={() => { void take(page, page, subject) }}>This page</Button>
          <Button disabled={busy} onClick={() => { void take(piece.first, last, subject) }}>The whole piece</Button>
        </div>
      )}</ForSubject>
      {said ? <p role="status">{said}</p> : null}
      <Button small onClick={onDone}>Close</Button>
    </div>
  )
}
