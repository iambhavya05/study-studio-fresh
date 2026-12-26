import { useEffect, useState } from 'react'
import { booksOf, fromLine } from '../../rules/books'
import { pictureOnSubject, removePicture } from '../../rules/books/files'
import type { PictureRec } from '../../rules/books/types'
import { useApp } from '../context'
import { useBook } from '../pdf/useBook'
import { Button, Confirm } from '../ui'
import { PageCanvas, useWidth } from './PageCanvas'
import { PickFile } from './PickFile'
import { useAddFile } from './useAddFile'

/** The address of a kept picture, for as long as it's on the screen. */
function useAddress(print: string | undefined): string | undefined {
  const { store, kept } = useApp()
  const [address, setAddress] = useState<string>()
  const here = print !== undefined && kept.has(print)
  useEffect(() => {
    if (!here || !print) return
    let live = true
    let made = ''
    store.file(print).then((blob) => {
      if (!live || !blob) return
      made = URL.createObjectURL(blob)
      setAddress(made)
    }).catch(() => undefined)
    return () => {
      live = false
      setAddress(undefined)
      if (made) URL.revokeObjectURL(made)
    }
  }, [store, print, here])
  return here ? address : undefined
}

function Whole({ picture, name }: { picture: PictureRec; name: string }) {
  const [wide, setWide] = useState(false)
  const address = useAddress(booksOf(useApp().world).file(picture.file)?.print)
  if (!address) return null
  return (
    <button type="button" className={wide ? 'picture wide' : 'picture'} aria-pressed={wide} aria-label={`${name}: ${wide ? 'smaller' : 'as wide as the screen'}`} onClick={() => setWide(!wide)}>
      <img src={address} alt={name} />
    </button>
  )
}

/** A box cut from a page, drawn from the file each time, so that it stays sharp. If the file or the page isn't here, only the words under it show. */
function Cut({ picture, name }: { picture: PictureRec; name: string }) {
  const file = booksOf(useApp().world).file(picture.file)
  const [wide, setWide] = useState(false)
  const [ref, width] = useWidth<HTMLSpanElement>()
  const now = useBook(file)
  if (now.is === 'locked') return <p className="status">Its file needs its password. Open it on the Map.</p>
  const book = now.is === 'open' ? now.book : undefined
  if (now.is === 'not here' || now.is === 'broken' || !picture.page || (book && picture.page > book.pages)) return null
  return (
    <button type="button" className={wide ? 'picture wide' : 'picture'} aria-pressed={wide} aria-label={`${name}: ${wide ? 'smaller' : 'as wide as the screen'}`} onClick={() => setWide(!wide)}>
      <span ref={ref} className="cutdrawn">{book ? <PageCanvas book={book} page={picture.page} part={picture.box} width={width} label={name} /> : 'Opening it.'}</span>
    </button>
  )
}

/** One picture under the notes, with its caption and where it's from. */
function Picture({ picture }: { picture: PictureRec }) {
  const app = useApp()
  const [asking, setAsking] = useState(false)
  const books = booksOf(app.world)
  const from = picture.page === undefined ? `From ${books.name(picture.file)}` : fromLine(books, picture.file, picture.page)
  const name = picture.caption || books.name(picture.file)
  return (
    <li>
      <figure>
        {picture.page === undefined ? <Whole picture={picture} name={name} /> : <Cut picture={picture} name={name} />}
        <figcaption>
          {picture.caption ? <p>{picture.caption}</p> : null}
          <p className="source">{from}</p>
        </figcaption>
      </figure>
      {asking ? (
        <Confirm question="Remove this picture from here?" yes="Remove it" no="Keep it" onYes={() => app.update((w, id) => removePicture(w, id, picture.id))} onNo={() => setAsking(false)} />
      ) : <Button small label={`Remove ${name}`} onClick={() => setAsking(true)}>Remove</Button>}
    </li>
  )
}

/** The pictures under a subject's notes, in the order they were added, and "Add a picture". */
export function Pictures({ subject }: { subject: string }) {
  const app = useApp()
  const add = useAddFile()
  const [said, setSaid] = useState('')
  const list = booksOf(app.world).picturesOn(subject)
  return (
    <div className="pictures">
      {list.length ? <ul className="plainlist">{list.map((p) => <Picture key={p.id} picture={p} />)}</ul> : null}
      {said ? <p role="status">{said}</p> : null}
      <PickFile label="Add a picture" kind="picture" onFile={async (chosen) => {
        setSaid('')
        const r = await add(chosen, 'picture')
        if ('why' in r) setSaid(r.why)
        else if (r.how !== 'back') app.update((w, id) => pictureOnSubject(w, id, r.file, subject, app.ctx.today))
      }} />
    </div>
  )
}
