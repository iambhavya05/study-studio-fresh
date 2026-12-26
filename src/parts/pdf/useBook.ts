import { useEffect, useState } from 'react'
import { setPages } from '../../rules/books/files'
import type { FileRec } from '../../rules/books/types'
import { useApp } from '../context'
import { type Book, NeedsPassword } from './book'
import { NotHere } from './shelf'

export type Opened =
  | { is: 'opening' } | { is: 'not here' } | { is: 'broken' }
  | { is: 'locked'; wrong: boolean; unlock(password: string): void }
  | { is: 'open'; book: Book }

/** Opens a kept PDF while this is on the screen, and keeps how many pages it has. */
export function useBook(file: FileRec | undefined): Opened {
  const app = useApp()
  const { shelf } = app
  const print = file?.print ?? ''
  const here = app.kept.has(print)
  const [tries, setTries] = useState(0)
  const [now, setNow] = useState<Opened & { print?: string }>({ is: 'opening' })
  useEffect(() => {
    if (!file || !here) return
    let live = true
    setNow((was) => (was.is === 'locked' ? was : { is: 'opening' }))
    shelf.use(print).then(async (book) => {
      const labels = await book.labels().catch(() => undefined)
      if (!live) return
      app.update((w, id) => setPages(w, id, file.id, book.pages, labels))
      setNow({ is: 'open', book, print })
    }, (e) => {
      if (!live) return
      if (e instanceof NeedsPassword) {
        setNow({ is: 'locked', wrong: e.wrong, unlock: (password) => { shelf.unlock(print, password); setTries((n) => n + 1) } })
      } else setNow({ is: e instanceof NotHere ? 'not here' : 'broken' })
    })
    return () => {
      live = false
      shelf.letGo(print)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [print, here, shelf, tries])
  if (!here) return { is: 'not here' }
  // The file may have been swapped for another one just now.
  return now.is === 'open' && now.print !== print ? { is: 'opening' } : now
}
