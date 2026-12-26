import { beforeEach, describe, expect, it } from 'vitest'
import { boxBetween, moveBox, sizeBox } from '../../src/parts/books/CutOut'
import { booksOf } from '../../src/rules/books'
import { indexOf } from '../../src/rules/index'
import { Store } from '../../src/storage/store'
import { choose, drawn, mountBooks, pdfFile, rowText } from '../helpers/books'
import { withSplit, worldOf } from '../helpers/map'
import { testBook } from '../helpers/pdf'
import { all, pick, wellMade } from '../helpers/practicescreen'
import { clock, settle, type Screen } from '../helpers/screen'

let n = 0
const db = () => `screens-reading-${++n}`
const BACK = 'Back to my objective'

/** Opens a subject from the Map, wherever it is in the outline. */
async function subject(s: Screen, name: string): Promise<void> {
  await s.tap('Map')
  if (!s.has(name)) await s.tapLabel('Show the parts of Law of torts').catch(() => undefined)
  await s.tap(name)
}
async function toPage(s: Screen, printed: string): Promise<void> {
  await s.type('Go to page', printed)
  await s.tap('Go')
}
/** The backup of one device, restored on another. */
async function restoreOn(s: Screen, from: string): Promise<void> {
  const store = await Store.open(() => new Date(), from)
  const text = JSON.stringify(await store.backup())
  store.close()
  await s.tap('Today')
  await s.tap('Restore a backup')
  ;(s.el.querySelector('.restore input[type="file"]') as HTMLInputElement).setAttribute('aria-label', 'the backup')
  await choose(s, 'the backup', new File([text], 'backup.json'))
  await s.tap("Replace what's here")
}

describe('reading a piece on the real screens', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('opens from the Subject screen a page at a time, keeps the place, and leaves Today as it was', async () => {
    const name = db()
    let s = await withSplit(name)
    await s.tap('Today')
    const offered = s.el.querySelector('.card')?.textContent
    await subject(s, 'Negligence')
    expect(s.text()).toContain('Theory not started')
    expect(s.text()).toContain('Chapter 2: Negligence. From Test book, pages 13 to 24.')
    await s.tap('Read')
    expect(s.text()).toContain('Page 1 of 12')
    expect(s.text()).toContain('Page 21 of the file. Printed 13.')
    expect(drawn.at(-1)).toEqual({ page: 21, part: undefined })
    expect(wellMade(s)).toEqual([])
    for (let i = 0; i < 4; i++) await s.tap('Next')
    expect(s.text()).toContain('Page 5 of 12')
    await s.unmount()
    s = await mountBooks(name, [], '#/today')
    expect(s.el.querySelector('.card')?.textContent).toBe(offered)
    await subject(s, 'Negligence')
    expect(s.text()).toContain('Reading theory')
    expect(s.has('Carry on at page 5 of 12')).toBe(true)
    await s.tap(BACK)
    await s.tapLabel('Show the parts of Law of torts').catch(() => undefined)
    expect(s.text()).toContain('Reading theory, page 5 of 12')
    expect(indexOf(await worldOf(name)).all('session')).toEqual([])
    await s.unmount()
  })

  it('the last page says so, and only a tick makes the theory Done', async () => {
    const s = await withSplit(db())
    await subject(s, 'Negligence')
    await s.tap('Read')
    await toPage(s, '99')
    expect(s.text()).toContain("That page isn't in this piece. It has pages 13 to 24.")
    await toPage(s, '24')
    expect(s.text()).toContain('Page 12 of 12')
    expect(s.text()).toContain("That's the end of this piece.")
    expect(s.has('Next')).toBe(false)
    await s.tap('Back to Negligence')
    expect(s.text()).toContain('Reading theory')
    await s.tap('Carry on at page 12 of 12')
    await s.tapLabel('Theory done')
    await s.tap('Back to Negligence')
    expect(all(s, '.status')).toContain('Theory done')
    await s.unmount()
  })

  it('takes the words of a page or of the whole piece, and says when there are none', async () => {
    const s = await withSplit(db())
    await subject(s, 'Negligence')
    await s.tap('Read')
    await s.tap('Take the text')
    await s.tap('This page')
    expect(s.text()).toContain('Added to your notes on Negligence.')
    await toPage(s, '18')
    await s.tap('Take the text')
    await s.tap('This page')
    expect(s.text()).toContain('This page is a picture, so it has no words to take. Cut out the part you need.')
    await s.tap('The whole piece')
    await s.tap('Back to Negligence')
    await s.tapLabel('Edit the notes')
    const notes = s.value('Notes')
    expect(notes.startsWith('From Test book, page 13.\nTest book, sheet 21.\n')).toBe(true)
    expect(notes).toContain('\n\nFrom Test book, pages 13 to 24.\nTest book, sheet 21.')
    expect(notes).toContain('Test book, sheet 32.')
    await s.unmount()
  })

  it('a cut picture shows its words after a restore, and draws again when the book is back', async () => {
    const [phone, other] = [db(), db()]
    const s = await withSplit(phone)
    await subject(s, 'Negligence')
    await s.tap('Read')
    await toPage(s, '20')
    await s.tap('Cut out a picture')
    expect(wellMade(s)).toEqual([])
    await s.type('Caption', 'Two lines that cross')
    await s.tap('Keep')
    await s.tap('Back to Negligence')
    expect(s.text()).toContain('Two lines that cross')
    expect(s.text()).toContain('From Test book, page 20')
    expect(drawn.at(-1)).toEqual({ page: 28, part: [0.1, 0.3, 0.8, 0.3] })
    await s.unmount()

    const t = await mountBooks(other, [])
    await restoreOn(t, phone)
    await subject(t, 'Negligence')
    drawn.length = 0
    expect(t.text()).toContain('Two lines that cross')
    expect(t.text()).toContain('From Test book, page 20')
    expect([drawn.length, t.el.querySelectorAll('.picture').length]).toEqual([0, 0])
    expect(t.has('Carry on at page 8 of 12')).toBe(true)
    await t.tap('Map')
    expect(rowText(t, 'Test book')).toContain("Test book isn't on this device. Add it again here.")
    await choose(t, 'Add Test book again', pdfFile(testBook(30), 'Another.pdf'))
    expect(rowText(t, 'Test book')).toContain("Test book isn't on this device.")
    await choose(t, 'Add Test book again', pdfFile(testBook()))
    expect(rowText(t, 'Test book')).not.toContain("isn't on this device")
    expect(t.text()).not.toContain('Where does each piece start?')
    await subject(t, 'Negligence')
    expect(drawn.at(-1)).toEqual({ page: 28, part: [0.1, 0.3, 0.8, 0.3] })
    await t.tap('Carry on at page 8 of 12')
    expect(t.text()).toContain('Page 28 of the file. Printed 20.')
    await t.unmount()
  })

  it('restored on a device that already has the book, everything opens at once', async () => {
    const [phone, other] = [db(), db()]
    const s = await withSplit(phone)
    await s.unmount()
    const t = await withSplit(other)
    await restoreOn(t, phone)
    await t.tap('Map')
    expect(rowText(t, 'Test book')).toContain('4 pieces')
    expect(t.text()).not.toContain("isn't on this device")
    await subject(t, 'Negligence')
    await t.tap('Read')
    expect(t.text()).toContain('Page 1 of 12')
    await t.unmount()
  })

  it('in a session, Read and Look show the pages and Try hides them, and the question is two taps from opening the app', async () => {
    const name = db()
    let s = await withSplit(name)
    await s.unmount()
    s = await mountBooks(name, [])
    expect(s.el.querySelector('.card h2')?.textContent).toBe('Negligence')
    await s.tap('Start')
    expect(s.el.querySelector('.session h2')?.textContent).toBe('Read')
    expect(s.has('Read')).toBe(true)
    await s.tap('Hide notes and explain')
    expect(s.taps).toBe(2)
    expect(s.text()).toContain('Explain Negligence without notes, as you would to a friend.')
    expect(s.text()).not.toContain('From Test book')
    await s.tap('Show my notes')
    expect(s.text()).toContain('Chapter 2: Negligence. From Test book, pages 13 to 24.')
    clock.now = new Date('2026-12-28T10:00:30+05:30')
    await s.tap('Read')
    clock.now = new Date('2026-12-28T10:01:30+05:30')
    await s.tap('Back to Negligence')
    expect(s.el.querySelector('.session h2')?.textContent).toBe('Look')
    await s.unmount()
    expect(indexOf(await worldOf(name)).all('session')[0].seconds).toBe(90)
  })

  it('a piece with no subject is asked for one before anything is taken, and can be read from "Books and files"', async () => {
    const name = db()
    const s = await withSplit(name)
    await s.tapLabel('Split Test book')
    await s.tapLabel('Change the subject of Chapter 4: Defamation')
    await pick(s, 'Subject of Chapter 4: Defamation', 'No subject yet')
    await s.tap('Save the split')
    await s.tap('Back to books and files')
    await s.tap('Test book')
    await s.tapLabel('Read: Chapter 4: Defamation')
    await s.tap('Take the text')
    expect(s.has('This page')).toBe(false)
    await pick(s, 'Which subject is this piece about?', 'Defamation')
    await s.tap('This page')
    expect(s.text()).toContain('Added to your notes on Defamation.')
    await s.tap('Back to books and files')
    expect(rowText(s, 'Test book')).toContain('4 pieces')
    await s.unmount()
    const w = await worldOf(name)
    expect(indexOf(w).theory(indexOf(w).find('Defamation') as string).start).toBeTruthy()
  })

  it('the test book added on the screen of Defamation is a piece there too, and is kept once', async () => {
    const name = db()
    const s = await withSplit(name)
    await subject(s, 'Defamation')
    await choose(s, 'Add a PDF', pdfFile(testBook()))
    await settle()
    expect(s.text()).toContain('Test book. From Test book, pages i to 52.')
    await s.unmount()
    const w = await worldOf(name)
    expect([booksOf(w).files.length, booksOf(w).piecesOn(indexOf(w).find('Defamation') as string).length]).toEqual([1, 2])
  })

  it('a piece can be saved as its own PDF', async () => {
    const names: string[] = []
    const real = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) { names.push(this.download) }
    try {
      const s = await withSplit(db())
      await s.tap('Test book')
      await s.tapLabel('Save as its own PDF: Chapter 2: Negligence')
      expect(names).toEqual(['Test book - Chapter 2 Negligence.pdf'])
      await s.unmount()
    } finally {
      HTMLAnchorElement.prototype.click = real
    }
  })
})

describe('the box round a picture', () => {
  it('moves and changes size without leaving the page', () => {
    expect(moveBox([0.1, 0.3, 0.8, 0.3], 0.5, -0.5)).toEqual([0.2, 0, 0.8, 0.3])
    expect(sizeBox([0.1, 0.3, 0.8, 0.3], 0.5, -0.5)).toEqual([0.1, 0.3, 0.9, 0.03])
    expect(boxBetween([0.9, 0.8], [0.4, 0.2])).toEqual([0.4, 0.2, 0.5, 0.6])
    const tiny = boxBetween([1, 1], [1, 1])
    expect(tiny[0] + tiny[2]).toBeLessThanOrEqual(1)
  })
})
