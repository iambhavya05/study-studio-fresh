import { beforeEach, describe, expect, it } from 'vitest'
import { booksOf } from '../../src/rules/books'
import { indexOf } from '../../src/rules/index'
import type { World } from '../../src/rules/types'
import { Store } from '../../src/storage/store'
import { choose, mountBooks, pdfFile, pictureFile, rowText } from '../helpers/books'
import { testBook } from '../helpers/pdf'
import { fullPhone } from '../helpers/phone'
import { wellMade } from '../helpers/practicescreen'
import { clock, type Screen } from '../helpers/screen'
import { lighthouse } from '../helpers/world'

let n = 0
const db = () => `screens-books-${++n}`
const BOOKS = 'Books and files'
const LEAVE = 'Back to books and files'
const STAYS = 'Stays on this device. Never uploaded, and not in the backup, so keep the original.'

async function started(name = db()): Promise<Screen> {
  const s = await mountBooks(name, [lighthouse])
  await s.tapStarting("Lighthouse Keeper's Certificate")
  await s.tap('Map')
  return s
}
/** A new PDF opens its split. This leaves that for later. */
async function addBook(s: Screen, file: File): Promise<void> {
  await choose(s, 'Add a PDF', file)
  if (s.has(LEAVE)) await s.tap(LEAVE)
}
async function kept(name: string): Promise<{ world: World; files: string[] }> {
  const s = await Store.open(() => new Date(), name)
  const out = { world: s.world, files: [...s.kept.keys()] }
  s.close()
  return out
}

describe('books and files on the real screens', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('a PDF added on the Map has a row with its name, size and pages, and the same one again is kept once', async () => {
    const name = db()
    const s = await started(name)
    expect(s.text()).toContain(BOOKS)
    expect(s.text()).toContain(STAYS)
    const book = pdfFile(testBook())
    await choose(s, 'Add a PDF', book)
    expect(s.text()).toContain('Where does each piece start?')
    await s.tap(LEAVE)
    expect(rowText(s, 'Test book')).toMatch(/\d+ KB, 60 pages/)
    await choose(s, 'Add a PDF', pdfFile(testBook(), 'Another name.pdf'))
    expect(s.text()).toContain('You already have this one.')
    expect(s.el.querySelectorAll('.file').length).toBe(1)
    expect(wellMade(s)).toEqual([])
    await s.unmount()
    const { world, files } = await kept(name)
    expect([booksOf(world).files.length, files.length]).toEqual([1, 1])
    expect(booksOf(world).files[0]).toMatchObject({ pages: 60, size: book.size })
  })

  it('on a subject it becomes one piece there, even if it was kept already, and theory has not started', async () => {
    const name = db()
    const s = await started(name)
    await addBook(s, pdfFile(testBook()))
    await s.tap('Fog')
    for (let i = 0; i < 2; i++) await choose(s, 'Add a PDF', pdfFile(testBook()))
    expect(s.text()).toContain('Test book. From Test book, pages i to 52.')
    expect(s.text()).toContain('Theory not started')
    await s.tap('Back to my objective')
    expect(rowText(s, 'Test book')).toContain('1 piece, theory done on 0')
    await s.tapLabel('Theory done: Fog')
    expect(rowText(s, 'Test book')).toContain('1 piece, theory done on 1')
    await s.unmount()
    expect((await kept(name)).files.length).toBe(1)
  })

  it('a picture on two subjects is kept once, and stays on one when it goes from the other', async () => {
    const name = db()
    const s = await started(name)
    for (const subject of ['Fog', 'Statistics']) {
      await s.tap(subject)
      await choose(s, 'Add a picture', pictureFile())
      expect(s.text()).toContain('From Page')
      expect(s.el.querySelectorAll('.picture img').length).toBe(1)
      expect(s.text()).toContain('Reading theory')
      await s.tap('Back to my objective')
    }
    expect(rowText(s, 'Page')).toContain('On Fog, Statistics.')
    await s.tap('Fog')
    await s.tapLabel('Remove Page')
    await s.tap('Remove it')
    expect(s.el.querySelectorAll('.picture img').length).toBe(0)
    expect((await kept(name)).files.length).toBe(1)
    await s.tap('Back to my objective')
    expect(rowText(s, 'Page')).toContain('On Statistics.')
    await s.tap('Statistics')
    await s.tapLabel('Remove Page')
    await s.tap('Remove it')
    await s.unmount()
    const after = await kept(name)
    expect([after.files.length, booksOf(after.world).files.length]).toEqual([0, 0])
  })

  it('a phone with no room keeps nothing and says so', async () => {
    const name = db()
    const s = await started(name)
    const phone = fullPhone()
    try {
      await choose(s, 'Add a PDF', pdfFile(testBook()))
      expect(s.text()).toContain("There isn't room for this file on this device.")
      expect(s.el.querySelectorAll('.file').length).toBe(0)
    } finally {
      phone.end()
    }
    await s.unmount()
    expect((await kept(name)).files).toEqual([])
  })

  it('asks for a password in the page, once each time the app is opened, and never keeps it', async () => {
    const name = db()
    let s = await started(name)
    const locked = { ...testBook(12), password: 'open sesame' }
    await choose(s, 'Add a PDF', pdfFile(locked, 'Locked.pdf'))
    expect(s.text()).toContain('Password for Locked')
    await s.type('Password for Locked', 'wrong one')
    await s.tap('Open it')
    expect(s.text()).toContain("That password didn't open it.")
    await s.type('Password for Locked', 'open sesame')
    await s.tap('Open it')
    expect(s.text()).toContain('Where does each piece start?')
    await s.tap(LEAVE)
    expect(rowText(s, 'Locked')).toContain('12 pages')
    await s.tap('Fog')
    await choose(s, 'Add a PDF', pdfFile(locked, 'Locked.pdf'))
    expect(s.text()).not.toContain('Password for Locked')
    expect(s.text()).toContain('Locked. From Locked, pages i to 4.')
    await s.unmount()
    expect(JSON.stringify((await kept(name)).world)).not.toContain('open sesame')
    s = await mountBooks(name, [lighthouse], '#/map')
    await s.tap('Locked')
    expect(s.text()).toContain('Password for Locked')
    await s.unmount()
  })

  it("a file that won't open stays in the list and says what to do", async () => {
    const s = await started()
    await choose(s, 'Add a PDF', pdfFile({ ...testBook(3), broken: true }, 'Damaged.pdf'))
    expect(rowText(s, 'Damaged')).toContain("This device can't open this file. Try it on a computer, save its pieces as PDFs there, and add those here.")
    await choose(s, 'Add a PDF', pictureFile())
    expect(s.text()).toContain("This isn't a PDF, so it wasn't added.")
    expect(s.el.querySelectorAll('.file').length).toBe(1)
    await s.unmount()
  })

  it('"Rename" and "Remove" ask first, say what goes, and take the kept file too', async () => {
    const name = db()
    const s = await started(name)
    await s.tap('Fog')
    await choose(s, 'Add a PDF', pdfFile(testBook()))
    await s.tap('Back to my objective')
    await s.tapLabel('Rename Test book')
    await s.type('Its name', 'Torts, third edition')
    await s.tap('Save')
    await s.tapLabel('Remove Torts, third edition')
    expect(s.text()).toContain('This removes the file and its 1 piece. Subjects, notes, theory and marks stay.')
    await s.tap('Keep it')
    expect(s.el.querySelectorAll('.file').length).toBe(1)
    await s.tapLabel('Remove Torts, third edition')
    await s.tap('Remove it')
    expect(s.el.querySelectorAll('.file').length).toBe(0)
    await s.unmount()
    const after = await kept(name)
    expect([after.files, after.world.records && indexOf(after.world).all('piece').length]).toEqual([[], 0])
  })

  it("after a restore a file that's here opens at once, one the backup doesn't know stays with no pieces, and a missing one can be added again", async () => {
    const [one, two] = [db(), db()]
    const s = await started(one)
    await s.tap('Fog')
    await choose(s, 'Add a PDF', pdfFile(testBook()))
    await choose(s, 'Add a picture', pictureFile())
    await s.unmount()
    const from = await Store.open(() => new Date(), one)
    const backup = JSON.stringify(await from.backup())
    from.close()
    expect(backup).not.toContain('sheet 21')

    const t = await started(two)
    await addBook(t, pdfFile(testBook(20), 'Only here.pdf'))
    await t.tap('Today')
    await t.tap('Restore a backup')
    const input = t.el.querySelector('.restore input[type="file"]') as HTMLInputElement
    input.setAttribute('aria-label', 'the backup')
    await choose(t, 'the backup', new File([backup], 'backup.json'))
    await t.tap("Replace what's here")
    await t.tap('Map')
    expect(rowText(t, 'Only here')).toContain('No pieces yet.')
    expect(rowText(t, 'Test book')).toContain("Test book isn't on this device. Add it again here.")
    expect(rowText(t, 'Test book')).toContain('1 piece, theory done on 0')
    // A different one doesn't bring it back. The same one does, and that's all it does.
    await addBook(t, pdfFile(testBook(30), 'Test book.pdf'))
    expect([...t.el.querySelectorAll('.file')].filter((f) => f.textContent?.includes("isn't on this device")).length).toBe(2)
    await choose(t, 'Add a PDF', pdfFile(testBook(), 'Under another name.pdf'))
    expect(t.text()).not.toContain('You already have this one.')
    expect(t.text()).not.toContain("Test book isn't on this device")
    expect(t.text()).not.toContain('Under another name')
    await t.tap('Fog')
    expect(t.el.querySelectorAll('.picture img').length).toBe(0)
    expect(t.text()).toContain('From Page')
    await choose(t, 'Add a picture', pictureFile('Again.jpg'))
    expect(t.el.querySelectorAll('.picture img').length).toBe(1)
    await t.unmount()
    expect(booksOf((await kept(two)).world).picturesOn(indexOf((await kept(two)).world).find('Fog') as string).length).toBe(1)
  })
})
