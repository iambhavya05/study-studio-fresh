import { useState } from 'react'
import { booksOf } from '../../rules/books'
import { swapFile } from '../../rules/books/files'
import type { FileInfo, FileRec } from '../../rules/books/types'
import { fingerprint, kindOfFile } from '../../storage/files'
import { useApp } from '../context'
import { type Book, NeedsPassword } from '../pdf/book'
import { Button } from '../ui'
import { CANT_OPEN, Password } from './OpenFile'
import { PickFile } from './PickFile'
import { NO_ROOM } from './useAddFile'

interface Chosen { info: FileInfo; blob: Blob }

/** "Swap the file": a better scan or a new edition takes this one's place. The old file stays until the new one is in use. */
export function SwapFile({ file, onDone }: { file: FileRec; onDone: () => void }) {
  const app = useApp()
  const [why, setWhy] = useState('')
  const [locked, setLocked] = useState<{ chosen: Chosen; wrong: boolean } | null>(null)
  const name = booksOf(app.world).name(file.id)
  const pdf = file.kind === 'pdf'

  const use = async ({ info, blob }: Chosen, book?: Book) => {
    const labels = await book?.labels().catch(() => undefined)
    if (book && file.pages && book.pages !== file.pages) {
      app.shelf.forget()
      app.shelf.waiting = { file: file.id, info, blob, book, labels }
      return app.go({ screen: 'map', split: file.id })
    }
    try {
      await app.store.keep({ ...info, blob })
    } catch {
      return setWhy(`${NO_ROOM} The old one stays.`)
    } finally {
      book?.close()
    }
    app.update((w, id) => swapFile(w, id, file.id, info, book?.pages, labels))
    onDone()
  }
  const open = async (chosen: Chosen, password?: string) => {
    try {
      await use(chosen, await app.shelf.look(chosen.blob, password))
    } catch (e) {
      if (e instanceof NeedsPassword) return setLocked({ chosen, wrong: e.wrong })
      setWhy(`${CANT_OPEN} The old one stays.`)
    }
  }
  const choose = async (file2: File) => {
    setWhy('')
    setLocked(null)
    const is = kindOfFile(file2)
    if (is?.kind !== file.kind) return setWhy(pdf ? "This isn't a PDF, so nothing was changed." : "This isn't a JPEG, PNG or WebP picture, so nothing was changed.")
    let print: string
    try {
      print = await fingerprint(file2)
    } catch {
      return setWhy("This file couldn't be read, so nothing was changed.")
    }
    if (booksOf(app.store.world).byPrint(print)) return setWhy('You already have this one.')
    const chosen: Chosen = { info: { print, name, ...is, size: file2.size }, blob: file2.slice(0, file2.size, is.type) }
    if (pdf) await open(chosen)
    else await use(chosen)
  }
  return (
    <div className="confirm" role="group" aria-label={`Swap ${name}`}>
      <p>{pdf ? 'Choose a better scan or a new edition. It takes the place of the old file, which goes. Pieces, places and pictures stay.'
        : 'Choose a better picture. It takes the place of the old one, which goes, on every subject that shows it.'}</p>
      {locked ? <Password name="the new file" wrong={locked.wrong} onGive={(password) => { void open(locked.chosen, password) }} /> : null}
      {why ? <p role="alert">{why}</p> : null}
      <PickFile label="Choose the new file" kind={file.kind} onFile={choose} />
      <Button small onClick={onDone}>Go back</Button>
    </div>
  )
}
