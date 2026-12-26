import { act } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { booksOf } from '../../src/rules/books'
import { change } from '../../src/rules/draft'
import { indexOf } from '../../src/rules/index'
import { Store } from '../../src/storage/store'
import { choose, drawn, mountBooks, pdfFile, rowText } from '../helpers/books'
import { underTorts, withBookAdded, withSplit, worldOf } from '../helpers/map'
import { testBook } from '../helpers/pdf'
import { pick, press, wellMade } from '../helpers/practicescreen'
import { clock, settle, type Screen } from '../helpers/screen'
import { pieceNames } from '../helpers/torts'

let n = 0
const db = () => `screens-split-${++n}`
const LEAVE = 'Back to books and files'
const values = (s: Screen, label: string) => [...s.el.querySelectorAll('label')].filter((l) => l.textContent?.startsWith(label)).map((l) => (document.getElementById(l.htmlFor) as HTMLInputElement).value)
const rows = (s: Screen) => values(s, 'Name of piece').map((name, i) => `${name} ${values(s, 'First page')[i]}-${values(s, 'Last page')[i]}`)
const row = (s: Screen, no: number) => s.el.querySelectorAll('.splitrow')[no - 1] as HTMLElement
const typeIn = async (s: Screen, no: number, label: 'First page' | 'Last page', text: string) => {
  const l = [...row(s, no).querySelectorAll('label')].find((x) => x.textContent === label) as HTMLLabelElement
  const was = l.textContent
  l.textContent = `${label} now`
  await s.type(`${label} now`, text)
  l.textContent = was
}
const inRow = (s: Screen, no: number, text: string) => press([...row(s, no).querySelectorAll('button')].find((b) => b.textContent === text))
const CHAPTERS = ['Chapter 1: Nature of torts 9-20', 'Chapter 2: Negligence 21-32', 'Chapter 3: Nuisance 33-44', 'Chapter 4: Defamation 45-56', 'Index 57-60']

describe('the split of a book on the real screens', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('suggests the chapters, makes smaller and bigger pieces, and saves only when asked', async () => {
    const name = db()
    const s = await withBookAdded(name)
    expect(s.text()).toContain('Where does each piece start?')
    expect(rows(s)).toEqual(CHAPTERS)
    expect([...s.el.querySelectorAll<HTMLInputElement>('.splitrow .tickbox')].map((b) => b.checked)).toEqual([true, true, true, true, false])
    expect(s.text()).toContain('Subject: Negligence. Already on your map.')
    expect(s.has('Make new subjects under \u201cunderstand the law of torts\u201d')).toBe(true)
    expect(wellMade(s)).toEqual([])
    await s.tap('Smaller pieces')
    expect(rows(s).length).toBe(9)
    expect(s.has('Smaller pieces')).toBe(false)
    await s.tap('Bigger pieces')
    expect(rows(s)).toEqual(CHAPTERS)
    expect(booksOf(await worldOf(name)).pieces(booksOf(await worldOf(name)).files[0].id)).toEqual([])
    await underTorts(s)
    await s.tap('Save the split')
    expect(s.text()).toContain('4 pieces saved. 3 new subjects under Law of torts.')
    await s.tap(LEAVE)
    expect(rowText(s, 'Test book')).toContain('4 pieces, theory done on 0')
    await s.tap('Test book')
    expect(rowText(s, 'Test book')).toContain('Chapter 2: Negligence. From Test book, pages 13 to 24. On Negligence.')
    await s.tapLabel('Split Test book')
    expect(rows(s)).toEqual(CHAPTERS.slice(0, 4))
    await s.tap('Smaller pieces')
    await underTorts(s)
    await s.tap('Save the split')
    expect(s.text()).toContain('8 pieces saved. 2 new subjects under Negligence. 6 have no subject yet.')
    await s.unmount()
  })

  it('shows a page under its row, starts a piece there, joins two, and asks before the rows start again', async () => {
    const s = await withBookAdded(db())
    drawn.length = 0
    await press(row(s, 2).querySelector('input[type="number"]'))
    expect(drawn.at(-1)?.page).toBe(21)
    expect(row(s, 2).textContent).toContain('Page 21 of the file')
    expect(row(s, 2).textContent).not.toContain('Start a new piece here')
    for (let i = 0; i < 6; i++) await inRow(s, 2, 'Next')
    expect(drawn.at(-1)?.page).toBe(27)
    await inRow(s, 2, 'Start a new piece here')
    expect(rows(s).slice(1, 3)).toEqual(['Chapter 2: Negligence 21-26', ' 27-32'])
    await s.tap('Save the split')
    expect(s.text()).toContain('This piece needs a name.')
    await s.type('Name of piece 3', 'Occupiers')
    expect(row(s, 3).textContent).toContain('New subject: Occupiers.')
    await s.tap('Smaller pieces')
    expect(s.text()).toContain('This starts the rows again. What you changed here goes.')
    await s.tap('Go back')
    expect(rows(s).length).toBe(6)
    await inRow(s, 3, 'Join with the one above')
    expect(rows(s)).toEqual(CHAPTERS)
    await s.tap('Smaller pieces')
    await s.tap('Start again')
    expect(rows(s).length).toBe(9)
    await s.unmount()
  })

  it('takes contents that are typed, and keeps rows that were changed if the app is closed', async () => {
    const name = db()
    let s = await withBookAdded(name)
    await s.tap('Type the contents')
    expect(values(s, 'Printed page 1 is page')).toEqual(['9'])
    await s.type('The contents, one piece on each line', 'Nature of torts 1\nNegligence ..... 13\nNuisance 25\nDefamation 37\nRemedies')
    await s.tap('Make the rows')
    expect(rows(s)).toEqual(['Nature of torts 9-20', 'Negligence 21-32', 'Nuisance 33-44', 'Defamation 45-60'])
    expect(s.text()).toContain("Line 5: This line doesn't end in a page number, so it was left out.")
    await s.type('Name of piece 4', 'Libel and slan')
    await s.unmount()
    s = await mountBooks(name, [], '#/map')
    await s.tapLabel('Split Test book')
    expect(rows(s)[3]).toBe('Libel and slan 45-60')
    await s.tap('Save the split')
    expect(s.text()).toContain('4 pieces saved.')
    await s.tap('Split')
    expect(s.text()).not.toContain('Line 5')
    await s.unmount()
  })

  it('asks before a saved piece goes, and changes nothing else', async () => {
    const name = db()
    const s = await withSplit(name)
    const before = await worldOf(name)
    await s.tapLabel('Split Test book')
    await typeIn(s, 3, 'First page', '34')
    await inRow(s, 2, 'Join with the one above')
    expect(rows(s)).toEqual(['Chapter 1: Nature of torts 9-33', 'Chapter 3: Nuisance 34-44', 'Chapter 4: Defamation 45-56'])
    await s.tap('Save the split')
    expect(s.text()).toContain('This takes away 1 piece and your place in it. Subjects, notes, pictures, theory and marks stay.')
    await s.tap('Save it')
    expect(s.text()).toContain('3 pieces saved.')
    await s.unmount()
    const after = await worldOf(name)
    expect(pieceNames(after, booksOf(after).files[0].id)[0]).toBe('Chapter 1: Nature of torts 9-33')
    for (const t of ['subject', 'connection', 'name', 'theory'] as const) expect(indexOf(after).all(t)).toEqual(indexOf(before).all(t))
  })

  it('a row can have any subject, or none', async () => {
    const name = db()
    const s = await withBookAdded(name)
    await s.tapLabel('Change the subject of Chapter 3: Nuisance')
    await pick(s, 'Subject of Chapter 3: Nuisance', 'Law of torts')
    expect(row(s, 3).textContent).toContain('Subject: Law of torts.')
    await s.tapLabel('Change the subject of Chapter 4: Defamation')
    await pick(s, 'Subject of Chapter 4: Defamation', 'No subject yet')
    await s.tap('Save the split')
    expect(s.text()).toContain('4 pieces saved. 1 new subject under \u201cunderstand the law of torts\u201d. 1 has no subject yet.')
    await s.unmount()
  })
})

/** Two pictures on Negligence, cut from pages 28 and 40, saved in another window. */
async function cutTwo(name: string): Promise<void> {
  const other = await Store.open(() => new Date(), name)
  const w = other.world
  const file = booksOf(w).files[0].id
  const subject = indexOf(w).find('Negligence') as string
  await other.save(change(w, other.newId, (d) => {
    for (const page of [28, 40]) d.add({ t: 'picture', subject, file, page, box: [0.1, 0.1, 0.5, 0.5], caption: `On page ${page}` })
  }))
  other.close()
  await act(async () => { window.dispatchEvent(new Event('focus')) })
  await settle(10)
}

describe('swapping the file', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('for one with fewer pages opens the split, where pieces past its end can\u2019t be saved. Leaving it keeps the old file', async () => {
    const name = db()
    const s = await withSplit(name)
    const print = booksOf(await worldOf(name)).files[0].print
    await cutTwo(name)
    await s.tapLabel('Swap the file: Test book')
    await choose(s, 'Choose the new file', pdfFile(testBook(30), 'New scan.pdf'))
    expect(s.text()).toContain('This one has 30 pages. The old one had 60. Check where each piece starts.')
    expect(rows(s)[1]).toBe('Chapter 2: Negligence 21-30')
    await s.tap('Save the split')
    expect([1, 2, 3, 4].map((i) => row(s, i).textContent?.includes("isn't in the file"))).toEqual([false, false, true, true])
    await s.tap(LEAVE)
    expect(rowText(s, 'Test book')).toContain('60 pages')
    expect(booksOf(await worldOf(name)).files[0].print).toBe(print)
    await s.tapLabel('Swap the file: Test book')
    await choose(s, 'Choose the new file', pdfFile(testBook(30), 'New scan.pdf'))
    await s.tapLabel('Save Chapter 3: Nuisance')
    await s.tapLabel('Save Chapter 4: Defamation')
    await s.tap('Save the split')
    await s.tap('Save it')
    expect(s.text()).toContain('2 pieces saved.')
    await s.tap(LEAVE)
    expect(rowText(s, 'Test book')).toContain('30 pages')
    // A picture cut from a page that's gone keeps its words. The other one is drawn.
    drawn.length = 0
    await s.tap('Negligence')
    expect(s.text()).toContain('On page 40')
    expect(s.text()).toContain('From Test book, page 40')
    expect(drawn.map((d) => d.page)).toEqual([28])
    await s.unmount()
    expect(booksOf(await worldOf(name)).files[0].print).not.toBe(print)
  })

  it('for one with as many pages happens at once, and the pieces stay', async () => {
    const name = db()
    const s = await withSplit(name)
    const better = testBook()
    better.pages[0] = { words: ['A better scan of the cover'] }
    await s.tapLabel('Swap the file: Test book')
    await choose(s, 'Choose the new file', pdfFile(testBook()))
    expect(s.text()).toContain('You already have this one.')
    await choose(s, 'Choose the new file', pdfFile(better, 'Better.pdf'))
    expect(s.text()).not.toContain('Choose the new file')
    expect(rowText(s, 'Test book')).toContain('4 pieces')
    await s.unmount()
    const kept = await Store.open(() => new Date(), name)
    expect([...kept.kept.keys()]).toEqual([booksOf(kept.world).files[0].print])
    kept.close()
  })
})
