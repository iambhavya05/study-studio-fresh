import type { Book } from '../../pdf/book'
import { Button } from '../../ui'
import { PageCanvas, useWidth } from '../PageCanvas'

/** A page shown under its row, to see where a piece starts. */
export function PagePreview({ book, page, first, onPage, onStart, onClose }: {
  book: Book; page: number; first?: number; onPage: (page: number) => void; onStart: () => void; onClose: () => void
}) {
  const [ref, width] = useWidth()
  return (
    <div className="preview" role="group" aria-label={`Page ${page} of the file`}>
      <div className="row">
        <Button small disabled={page <= 1} onClick={() => onPage(page - 1)}>Back</Button>
        <Button small disabled={page >= book.pages} onClick={() => onPage(page + 1)}>Next</Button>
        <Button small onClick={onClose}>Close the page</Button>
      </div>
      <div ref={ref}><PageCanvas book={book} page={page} width={width} label={`Page ${page} of the file`} /></div>
      <p role="status">{`Page ${page} of the file`}</p>
      {first !== undefined && page > first ? <Button onClick={onStart}>Start a new piece here</Button> : null}
    </div>
  )
}
