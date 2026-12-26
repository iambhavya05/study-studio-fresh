import { useId, useState, type ReactNode } from 'react'
import { booksOf } from '../../rules/books'
import type { FileRec } from '../../rules/books/types'
import { useApp } from '../context'
import type { Book } from '../pdf/book'
import { useBook } from '../pdf/useBook'
import { PickFile } from './PickFile'
import { useAddFile } from './useAddFile'

export const CANT_OPEN = "This device can't open this file. Try it on a computer, save its pieces as PDFs there, and add those here."

/** Asks for a PDF's password, in the page. It's never kept anywhere but in the open app. */
export function Password({ name, wrong, onGive }: { name: string; wrong: boolean; onGive: (password: string) => void }) {
  const id = useId()
  const [text, setText] = useState('')
  return (
    <form className="box" onSubmit={(e) => { e.preventDefault(); if (text) onGive(text) }}>
      <label htmlFor={id}>{`Password for ${name}`}</label>
      <p className="hint">It isn't saved. You'll be asked again the next time you open the app.</p>
      {wrong ? <p role="alert">That password didn't open it.</p> : null}
      <input id={id} type="password" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="plain">Open it</button>
    </form>
  )
}

/** "Test book isn't on this device. Add it again here." Only the same file brings everything back. */
export function AddAgain({ file }: { file: FileRec }) {
  const app = useApp()
  const add = useAddFile()
  const [said, setSaid] = useState('')
  const name = booksOf(app.world).name(file.id)
  return (
    <div className="again">
      <p>{`${name} isn't on this device. Add it again here.`}</p>
      <PickFile label="Add it again" name={`Add ${name} again`} kind={file.kind} stays={false} onFile={async (chosen) => {
        const r = await add(chosen, file.kind)
        setSaid('why' in r ? r.why : r.file === file.id ? '' : `That's another file. It's in "Books and files" now, by itself.`)
      }} />
      {said ? <p role="alert">{said}</p> : null}
    </div>
  )
}

/** Opens a kept PDF for what's inside, or says what's in the way. */
export function OpenFile({ file, children }: { file: FileRec; children: (book: Book) => ReactNode }) {
  const app = useApp()
  const now = useBook(file)
  switch (now.is) {
    case 'open': return <>{children(now.book)}</>
    case 'opening': return <p role="status">Opening it.</p>
    case 'locked': return <Password name={booksOf(app.world).name(file.id)} wrong={now.wrong} onGive={now.unlock} />
    case 'broken': return <p role="alert">{CANT_OPEN}</p>
    case 'not here': return <AddAgain file={file} />
  }
}
