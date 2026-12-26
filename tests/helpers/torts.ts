import { addFromText, newObjective, startSubject } from '../../src/rules/apply'
import { booksOf } from '../../src/rules/books'
import { firstDepth, startsAt, type Entry } from '../../src/rules/books/contents'
import { addFile, setPages } from '../../src/rules/books/files'
import { freshRows, savedRows, type Row } from '../../src/rules/books/rows'
import { saveSplit, type Mode } from '../../src/rules/books/split'
import { emptyWorld, type World } from '../../src/rules/types'
import { type PlanEntry, testBook } from './pdf'
import { newId, sid } from './world'

// The test book in the rules, without its PDF.

export const LABELS = Array.from({ length: 60 }, (_, i) => (i < 8 ? ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii'][i] : String(i - 7)))
const entries = (list: PlanEntry[]): Entry[] => list.map((e) => ({ title: e.title, page: e.page, inside: entries(e.inside ?? []) }))
export const CONTENTS = entries(testBook().contents ?? [])
export const info = (name = 'Test book', print = 'f'.repeat(64)) => ({ print, name, kind: 'pdf' as const, type: 'application/pdf', size: 23217 })

/** "understand the law of torts", Law of torts under it, and Negligence under that. */
export function torts(): { world: World; objective: string } {
  const o = newObjective(emptyWorld(), newId, { words: 'understand the law of torts', kind: 'understand' })
  const s = startSubject(o.world, newId, o.objective, 'Law of torts')
  return { world: addFromText(s.world, newId, 'Negligence', s.subject), objective: o.objective }
}
export function withTestBook(world: World): { world: World; file: string } {
  const r = addFile(world, newId, info())
  return { world: setPages(r.world, newId, r.file, 60, LABELS), file: r.file }
}
export const rowsAt = (world: World, file: string, depth = firstDepth(CONTENTS), contents = CONTENTS, pages = 60): Row[] =>
  freshRows(world, file, startsAt(contents, depth).starts, pages)
export const save = (world: World, file: string, rows: Row[], place?: string, mode: Mode = 'new') => saveSplit(world, newId, { file, rows, mode, place })
/** The map from the task, with the test book split into its four chapters. */
export function splitBook(): { world: World; file: string; objective: string } {
  const t = torts()
  const b = withTestBook(t.world)
  return { world: save(b.world, b.file, rowsAt(b.world, b.file), sid(b.world, 'Law of torts')).world, file: b.file, objective: t.objective }
}
export const pages = (rows: Row[]) => rows.map((r) => `${r.on ? '' : 'no '}${r.name} ${r.first}-${r.last}`)
export const pieceNames = (world: World, file: string) => booksOf(world).pieces(file).map((p) => `${p.name} ${p.first}-${p.last}`)
export { savedRows }
