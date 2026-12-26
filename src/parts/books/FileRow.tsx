import { useState } from 'react'
import { dropTyped } from '../../rules/actions'
import { booksOf } from '../../rules/books'
import { fileLines, removeFile, removeLine, renameFile } from '../../rules/books/files'
import type { FileRec } from '../../rules/books/types'
import { useApp, useIsTyped, useTyped } from '../context'
import { Box, Button, Confirm } from '../ui'
import { AddAgain, OpenFile } from './OpenFile'
import { PieceList } from './PieceList'
import { SwapFile } from './SwapFile'

function Rename({ file, onDone }: { file: FileRec; onDone: () => void }) {
  const app = useApp()
  const box = `file/${file.id}/name`
  const [text, setText] = useTyped(box, booksOf(app.world).name(file.id))
  const end = (save: boolean) => {
    app.update((w, id) => dropTyped(save && text.trim() ? renameFile(w, id, file.id, text.trim()) : w, box))
    onDone()
  }
  return (
    <div role="group" aria-label="Rename">
      <Box label="Its name" value={text} onChange={setText} />
      <div className="row">
        <Button onClick={() => end(true)}>Save</Button>
        <Button onClick={() => end(false)}>Go back</Button>
      </div>
    </div>
  )
}

/** One file: its name, its size and pages, what's made of it, and what can be done with it. */
export function FileRow({ file, open, onOpen }: { file: FileRec; open: boolean; onOpen: () => void }) {
  const app = useApp()
  const { world, ctx } = app
  const [renaming, setRenaming] = useState(useIsTyped(`file/${file.id}/name`))
  const [asking, setAsking] = useState(false)
  const [swapping, setSwapping] = useState(false)
  const name = booksOf(world).name(file.id)
  const pdf = file.kind === 'pdf'
  const here = app.kept.has(file.print)
  return (
    <li className="file" id={`file-${file.id}`}>
      {pdf ? <button type="button" className="name" aria-expanded={open} onClick={onOpen}>{name}</button> : <p className="name filename">{name}</p>}
      {fileLines(world, ctx.packs, file.id).map((line) => <p key={line} className="status">{line}</p>)}
      {!here ? <AddAgain file={file} /> : pdf && (open || !file.pages) ? <OpenFile file={file}>{(book) => (open ? <PieceList file={file} book={book} /> : null)}</OpenFile> : null}
      {pdf && open && !here ? <PieceList file={file} /> : null}
      {renaming ? <Rename file={file} onDone={() => setRenaming(false)} /> : null}
      {asking ? (
        <Confirm question={removeLine(world, file.id)} yes="Remove it" no="Keep it"
          onYes={() => app.update((w, id) => removeFile(w, id, file.id))} onNo={() => setAsking(false)} />
      ) : null}
      {swapping ? <SwapFile file={file} onDone={() => setSwapping(false)} /> : null}
      {renaming || asking || swapping ? null : (
        <div className="row">
          {pdf && here ? <Button small label={`Split ${name}`} onClick={() => { app.shelf.forget(); app.go({ screen: 'map', split: file.id }) }}>Split</Button> : null}
          <Button small label={`Rename ${name}`} onClick={() => setRenaming(true)}>Rename</Button>
          <Button small label={`Swap the file: ${name}`} onClick={() => setSwapping(true)}>Swap the file</Button>
          <Button small label={`Remove ${name}`} onClick={() => setAsking(true)}>Remove</Button>
        </div>
      )}
    </li>
  )
}
