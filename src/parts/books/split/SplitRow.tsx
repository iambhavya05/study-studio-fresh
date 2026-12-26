import { useId, useState } from 'react'
import { indexOf } from '../../../rules/index'
import { pageIn, rowProblem, type Row } from '../../../rules/books/rows'
import type { Found } from '../../../rules/books/split'
import { useApp } from '../../context'
import type { Book } from '../../pdf/book'
import { subjectOptions } from '../../practice/QuestionInfo'
import { Select } from '../../Select'
import { Box, Button } from '../../ui'
import { PagePreview } from './PagePreview'

const NONE = 'No subject yet'

/** A page number. Tapping it shows that page under the row. */
function PageBox({ label, value, onChange, onShow }: { label: string; value: string; onChange: (text: string) => void; onShow: () => void }) {
  const id = useId()
  return (
    <div className="box pagebox">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" inputMode="numeric" min={1} value={value} onChange={(e) => onChange(e.target.value)} onClick={onShow}
        onKeyDown={(e) => { if (e.key === 'Enter') onShow() }} />
    </div>
  )
}

export interface RowActions {
  change(key: string, patch: Partial<Pick<Row, 'on' | 'name' | 'subject'>>): void
  first(key: string, text: string): void
  last(key: string, text: string): void
  start(key: string, page: number): void
  join(key: string): void
}

/** One piece while the split is being changed. Everything in it can be changed. */
export function SplitRow({ row, no, book, found, act, checked }: { row: Row; no: number; book: Book; found: Found; act: RowActions; checked: boolean }) {
  const app = useApp()
  const [page, setPage] = useState<number | null>(null)
  const [choosing, setChoosing] = useState(false)
  const id = useId()
  const ix = indexOf(app.world)
  const problem = rowProblem(row, book.pages)
  const name = row.name.trim() || `Piece ${no}`
  const show = (text: string) => { const p = pageIn(text, book.pages); if (p) setPage(p) }
  const subject = found.is === 'has' ? `Subject: ${ix.name(found.subject)}.` : found.is === 'match' ? `Subject: ${ix.name(found.subject)}. Already on your map.`
    : found.is === 'new' ? `New subject: ${found.name}.` : `${NONE}.`
  return (
    <li className={row.on ? 'splitrow' : 'splitrow off'} id={`row-${row.key}`} aria-label={name}>
      <div className="splithead">
        <label className="tickwrap"><input type="checkbox" className="tickbox" aria-label={`Save ${name}`} checked={row.on} onChange={() => act.change(row.key, { on: !row.on })} /></label>
        <div className="grow"><Box label={`Name of piece ${no}`} value={row.name} onChange={(v) => act.change(row.key, { name: v })} /></div>
      </div>
      <div className="twopages">
        <PageBox label="First page" value={row.first} onChange={(v) => { act.first(row.key, v); if (page !== null) show(v) }} onShow={() => show(row.first)} />
        <PageBox label="Last page" value={row.last} onChange={(v) => { act.last(row.key, v); if (page !== null) show(v) }} onShow={() => show(row.last)} />
      </div>
      {problem && (checked || row.name.trim()) ? <p className="problems" role={checked ? 'alert' : undefined}>{problem}</p> : null}
      {page !== null ? (
        <PagePreview book={book} page={page} first={pageIn(row.first, book.pages)} onPage={setPage} onClose={() => setPage(null)}
          onStart={() => { act.start(row.key, page); setPage(null) }} />
      ) : null}
      {row.on ? <p className="status" id={id}>{subject}</p> : null}
      {choosing ? (
        <Select label={`Subject of ${name}`} value={row.subject ?? '-'} options={[{ value: '-', label: 'Find it by its name' }, ...subjectOptions(app.world, NONE)]}
          onChange={(v) => { act.change(row.key, { subject: v === '-' ? undefined : v }); setChoosing(false) }} />
      ) : null}
      <div className="row">
        {row.on && !choosing ? <Button small label={`Change the subject of ${name}`} onClick={() => setChoosing(true)}>Change the subject</Button> : null}
        {no > 1 ? <Button small label={`Join ${name} with the one above`} onClick={() => act.join(row.key)}>Join with the one above</Button> : null}
      </div>
    </li>
  )
}
