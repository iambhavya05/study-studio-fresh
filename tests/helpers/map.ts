import { addFromText, newObjective, startSubject } from '../../src/rules/apply'
import type { World } from '../../src/rules/types'
import { emptyWorld } from '../../src/rules/types'
import { Store } from '../../src/storage/store'
import { choose, mountBooks, pdfFile } from './books'
import { testBook } from './pdf'
import type { Screen } from './screen'

/** Saves a world on a device before the app opens. */
export async function seed(db: string, make: (newId: () => string) => World): Promise<void> {
  const s = await Store.open(() => new Date('2026-12-28T04:30:00Z'), db)
  await s.save(make(s.newId))
  s.close()
}
export async function worldOf(db: string): Promise<World> {
  const s = await Store.open(() => new Date(), db)
  const w = s.world
  s.close()
  return w
}

/** "understand the law of torts", Law of torts under it, and Negligence under that. */
export const tortsMap = (newId: () => string): World => {
  const o = newObjective(emptyWorld(), newId, { words: 'understand the law of torts', kind: 'understand' })
  const s = startSubject(o.world, newId, o.objective, 'Law of torts')
  return addFromText(s.world, newId, 'Negligence', s.subject)
}

/** That map on the screen, with the test book just added: its split is open. */
export async function withBookAdded(db: string): Promise<Screen> {
  await seed(db, tortsMap)
  const s = await mountBooks(db, [], '#/map')
  await choose(s, 'Add a PDF', pdfFile(testBook()))
  return s
}
/** And its four chapters saved, under Law of torts. */
export async function withSplit(db: string): Promise<Screen> {
  const s = await withBookAdded(db)
  await underTorts(s)
  await s.tap('Save the split')
  await s.tap('Back to books and files')
  return s
}
export async function underTorts(s: Screen): Promise<void> {
  const { pick } = await import('./practicescreen')
  await pick(s, 'Under which objective or subject?', 'Law of torts')
}
