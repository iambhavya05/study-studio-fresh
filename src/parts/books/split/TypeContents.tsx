import { useId, useState } from 'react'
import { readContents, type TypedContents } from '../../../rules/books/contents'
import { useTyped } from '../../context'
import { Box, Button } from '../../ui'

/** "Type the contents", for a book that has no contents list of its own. The words stay in the box until they're used. */
export function TypeContents({ file, pages, start, onMake, onClose }: {
  file: string; pages: number; start: number; onMake: (read: TypedContents, one: number) => void; onClose: () => void
}) {
  const id = useId()
  const [text, setText] = useTyped(`contents/${file}/text`)
  const [one, setOne] = useTyped(`contents/${file}/one`, String(start))
  const [wrong, setWrong] = useState(false)
  const make = () => {
    const page = /^\d+$/.test(one) ? Number(one) : 0
    const ok = page >= 1 && page <= pages
    setWrong(!ok)
    if (ok && text.trim()) onMake(readContents(text, page, pages), page)
  }
  return (
    <div className="confirm" role="group" aria-label="Type the contents">
      <Box label="The contents, one piece on each line" hint="Its name, then the printed page it starts on, such as: Negligence 13" value={text} lines={8} onChange={setText} />
      <p className="inline">
        <label htmlFor={id}>Printed page 1 is page </label>
        <input id={id} type="number" inputMode="numeric" min={1} max={pages} value={one} onChange={(e) => setOne(e.target.value)} />
        <span> of the file</span>
      </p>
      {wrong ? <p role="alert">{`That page isn't in the file. The file has pages 1 to ${pages}.`}</p> : null}
      <div className="row">
        <Button onClick={make}>Make the rows</Button>
        <Button onClick={onClose}>Go back</Button>
      </div>
    </div>
  )
}
