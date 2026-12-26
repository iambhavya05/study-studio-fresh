import { useEffect, useRef, useState } from 'react'
import { toggleDone } from '../../rules/actions'
import { booksOf, pagesLine, printedPage } from '../../rules/books'
import { findPage, openPiece, pageOf, placeIn, turnTo } from '../../rules/books/reading'
import type { PieceRec } from '../../rules/books/types'
import { viewOf } from '../../rules/progress'
import { questionFor } from '../../rules/serve'
import { useApp } from '../context'
import type { Book } from '../pdf/book'
import { Box, Button, Tick } from '../ui'
import { CutOut } from './CutOut'
import { OpenFile } from './OpenFile'
import { Sheet, ZOOMS } from './Sheet'
import { TakeText } from './TakeText'

/** "Theory done" on the last page, where a subject can have it. The app never ticks it. */
function EndOfPiece({ subject }: { subject?: string }) {
  const app = useApp()
  const { world, ctx } = app
  const view = viewOf(world, ctx.packs, subject ? questionFor(world, ctx, subject).objective : undefined)
  const canTick = subject && view.parts(subject).length === 0 && view.canBeDone(subject)
  return (
    <div className="ended">
      <p role="status">That's the end of this piece.</p>
      {canTick ? <Tick label="Theory done" checked={Boolean(view.ix.theory(subject).done)} onChange={() => app.update((w, id) => toggleDone(w, id, subject, ctx.today))} /> : null}
    </div>
  )
}

function GoTo({ piece, onPage }: { piece: PieceRec; onPage: (page: number) => void }) {
  const books = booksOf(useApp().world)
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)
  const go = () => {
    const page = findPage(books, piece, text)
    setWrong(page === undefined)
    if (page === undefined) return
    setText('')
    onPage(page)
  }
  return (
    <form className="goto" onSubmit={(e) => { e.preventDefault(); go() }}>
      <Box label="Go to page" value={text} onChange={(v) => { setText(v); setWrong(false) }} />
      <button type="submit" className="small">Go</button>
      {wrong ? <p role="alert">{`That page isn't in this piece. It has ${pagesLine(books, piece.file, piece.first, piece.last)}.`}</p> : null}
    </form>
  )
}

function Turning({ piece, book }: { piece: PieceRec; book: Book }) {
  const app = useApp()
  const { world, ctx } = app
  const books = booksOf(world)
  const [zoom, setZoom] = useState(1)
  const [doing, setDoing] = useState<'cut' | 'take' | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const last = Math.min(piece.last, book.pages)
  const page = Math.min(placeIn(books, piece) ?? piece.first, last)
  useEffect(() => { app.update((w, id) => openPiece(w, id, piece.id, ctx.today)) }, [piece.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const turn = (to: number) => {
    setDoing(null)
    app.update((w, id) => turnTo(w, id, piece.id, to, ctx.today))
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView?.()
  }
  const printed = printedPage(books, piece.file, page)
  const subject = books.subject(piece.id)
  const where = `Page ${page} of the file`
  const says = pageOf(piece, page)
  return (
    <>
      <p ref={top} role="status">{says.charAt(0).toUpperCase() + says.slice(1)}</p>
      {doing === 'cut' ? <CutOut piece={piece} page={page} book={book} onDone={() => setDoing(null)} /> : (
        <>
          <Sheet book={book} page={page} zoom={zoom} onZoom={setZoom} label={where} />
          <p className="status">{printed && printed !== String(page) ? `${where}. Printed ${printed}.` : `${where}.`}</p>
          <div className="row turn">
            <Button disabled={page <= piece.first} onClick={() => turn(page - 1)}>Back</Button>
            {page < last ? <Button main onClick={() => turn(page + 1)}>Next</Button> : null}
            <Button small disabled={zoom <= ZOOMS[0]} onClick={() => setZoom(ZOOMS.filter((z) => z < zoom - 0.01).pop() ?? 1)}>Smaller</Button>
            <Button small disabled={zoom >= ZOOMS[ZOOMS.length - 1]} onClick={() => setZoom(ZOOMS.find((z) => z > zoom + 0.01) ?? zoom)}>Bigger</Button>
          </div>
          {page === last ? <EndOfPiece subject={subject} /> : null}
          {doing === 'take' ? <TakeText piece={piece} page={page} book={book} onDone={() => setDoing(null)} /> : (
            <div className="row">
              <Button small onClick={() => setDoing('cut')}>Cut out a picture</Button>
              <Button small onClick={() => setDoing('take')}>Take the text</Button>
            </div>
          )}
          <GoTo piece={piece} onPage={turn} />
        </>
      )}
    </>
  )
}

/** One piece, a page at a time, with every diagram in place. Reading opens no session. */
export function Reader({ piece: id, back, onBack }: { piece: string; back: string; onBack: () => void }) {
  const books = booksOf(useApp().world)
  const piece = books.piece(id)
  const file = piece ? books.file(piece.file) : undefined
  if (!piece || !file) {
    return (
      <section>
        <p>This piece isn't here any more.</p>
        <Button main onClick={onBack}>{back}</Button>
      </section>
    )
  }
  return (
    <section className="reader" aria-label="Reading">
      <Button small onClick={onBack}>{back}</Button>
      <h1>{piece.name}</h1>
      <OpenFile file={file}>{(book) => (piece.first > book.pages ? <p role="alert">These pages aren't in the file any more. Split it again on the Map.</p> : <Turning piece={piece} book={book} />)}</OpenFile>
    </section>
  )
}
