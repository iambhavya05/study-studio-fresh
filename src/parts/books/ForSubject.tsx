import type { ReactNode } from 'react'
import { booksOf } from '../../rules/books'
import { setPieceSubject } from '../../rules/books/reading'
import type { PieceRec } from '../../rules/books/types'
import { useApp } from '../context'
import { subjectOptions } from '../practice/QuestionInfo'
import { Select } from '../Select'

/** What's taken from a piece goes to its subject. A piece that has none yet is asked for one first. */
export function ForSubject({ piece, children }: { piece: PieceRec; children: (subject: string) => ReactNode }) {
  const app = useApp()
  const subject = booksOf(app.world).subject(piece.id)
  if (subject) return <>{children(subject)}</>
  return (
    <Select label="Which subject is this piece about?" value="" hint="What you take from it goes there." options={subjectOptions(app.world, 'Choose a subject')}
      onChange={(s) => { if (s) app.update((w, id) => setPieceSubject(w, id, piece.id, s)) }} />
  )
}
