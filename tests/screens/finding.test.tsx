import { beforeEach, describe, expect, it } from 'vitest'
import { setNotes } from '../../src/rules/actions'
import { indexOf } from '../../src/rules/index'
import { mountBooks } from '../helpers/books'
import { holes } from '../helpers/holes'
import { seed, worldOf } from '../helpers/map'
import { all, press, wellMade } from '../helpers/practicescreen'
import { clock, type Screen } from '../helpers/screen'
import { tapWord } from '../helpers/tapword'
import { MON, newId } from '../helpers/world'

let n = 0
const db = () => `screens-finding-${++n}`
const NOTES = 'Near one, gravity bends light.\nEven time runs slowly.\n\nPast the point of no return, nothing gets out.'

/** Black holes on the screen, with notes. */
async function reading(name: string): Promise<{ s: Screen; hole: string }> {
  const h = holes()
  await seed(name, () => setNotes(h.world, newId, h.hole, NOTES, MON))
  return { s: await mountBooks(name, [], `#/subject/${h.hole}`), hole: h.hole }
}
const rowIn = (s: Screen, list: string, text: string) => [...s.el.querySelectorAll(`section[aria-label="${list}"] li`)].find((li) => li.textContent?.includes(text))?.textContent ?? ''

describe('opening any word of the notes', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('notes are text until "Edit", and a tapped word opens a panel below its paragraph', async () => {
    const { s } = await reading(db())
    expect(() => s.box('Notes')).not.toThrow()
    expect(s.el.querySelector('textarea')).toBe(null)
    await tapWord(s, 'gravity')
    const panel = s.el.querySelector('.word')
    expect(panel?.previousElementSibling?.textContent).toContain('Near one, gravity')
    expect(panel?.querySelector('.wordname')?.textContent).toBe('Gravity')
    expect(['Part of Black holes', 'Needed before Black holes', 'Just related', 'For later'].every((x) => s.has(x))).toBe(true)
    await s.tap('Take in the word after')
    expect(all(s, '.wordname')).toEqual(['Gravity bends'])
    for (let i = 0; i < 4; i++) await s.tap('Take in the word after')
    expect(all(s, '.wordname')).toEqual(['Gravity bends light. Even time runs'])
    expect(s.has('Take in the word after')).toBe(false)
    expect(wellMade(s)).toEqual([])
    await s.tap('Keep reading')
    await s.tapLabel('Edit the notes')
    expect(s.value('Notes')).toBe(NOTES)
    await s.unmount()
  })

  it('"Just related" is a side trip: the counts stay, one tap goes back, and after its session too', async () => {
    const name = db()
    const { s } = await reading(name)
    await s.tap('Today')
    const counts = s.el.querySelector('.counts')?.textContent
    await s.tap('Map')
    await s.tap('Black holes')
    await tapWord(s, 'gravity')
    await s.tap('Just related')
    expect(s.text()).toContain('Added Gravity. Side trip from Black holes.')
    await s.tap('Open')
    expect(all(s, 'h1')).toEqual(['Gravity'])
    expect(s.text()).toContain('Side trip from Black holes.')
    expect(all(s, '.lastopened button')).toEqual(['Black holes'])
    await s.tap('Black holes')
    expect(all(s, 'h1')).toEqual(['Black holes'])
    await s.tap('Gravity')
    await s.tap('Start')
    await s.tap("I've had a look")
    await s.tap('Look again')
    await s.tap('Yes')
    expect(all(s, 'button.main')).toEqual(['Back to Black holes'])
    await s.tap('Back to Today')
    expect(s.el.querySelector('.counts')?.textContent).toBe(counts)
    await s.tap('Map')
    expect(rowIn(s, 'Side trips', 'Gravity')).toContain('Side trip from Black holes.')
    await s.unmount()
    clock.now = new Date('2026-12-29T10:00:00+05:30')
    const next = await mountBooks(name, [])
    expect(next.el.querySelector('.card')?.textContent).toContain('Gravity')
    await next.unmount()
  })

  it('a word reached by another name opens the same subject, from the small box too', async () => {
    const { s } = await reading(db())
    await s.type('Open a word from this text', 'point of no return')
    await s.tap('Open it')
    expect(all(s, '.wordname')).toEqual(['Event horizon'])
    expect(s.el.querySelector('.word')?.textContent).toContain('Part of Black holes, for')
    expect(s.has('Just related')).toBe(false)
    await s.tap('Open')
    expect(all(s, 'h1')).toEqual(['Event horizon'])
    await s.tap('Black holes')
    await s.type('Open a word from this text', 'telescope')
    await s.tap('Open it')
    expect(s.text()).toContain("That isn't in this text.")
    await s.unmount()
  })

  it('"For later" waits on the Map with where it was found, and can be connected or dropped', async () => {
    const name = db()
    const { s, hole } = await reading(name)
    for (const word of ['gravity', 'time']) {
      await tapWord(s, word)
      await s.tap('For later')
      await s.tap('Keep reading')
    }
    await s.tap('Map')
    expect(rowIn(s, 'For later', 'Gravity')).toContain('Found in Black holes.')
    await s.tapLabel('Drop Time')
    await s.tap('Drop it')
    await s.tapLabel('Connect Gravity')
    await s.type('Connect Gravity to', 'black')
    expect(s.text()).toContain("black isn't on your map yet, so it will be added.")
    expect(all(s, '[aria-label="On your map"] button')).toEqual(['Black holes'])
    await press(s.el.querySelector('[aria-label="On your map"] button'))
    await s.tap('Part of')
    expect(s.el.querySelector('section[aria-label="For later"]')).toBe(null)
    await s.unmount()
    const w = await worldOf(name)
    expect(indexOf(w).from(indexOf(w).find('Gravity') as string).map((c) => [c.type, c.to])).toEqual([['part', hole]])
  })
})

describe('tidying by hand', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('connects, renames, takes a connection away and removes a subject, asking first', async () => {
    const { s } = await reading(db())
    await s.tap('Connect')
    await s.type('Connect Black holes to', 'Stars')
    await s.tap('Needed before this')
    expect(all(s, '.conn h3')).toEqual(['Part of', 'Parts', 'Needed before this'])
    await s.tap('Rename')
    await s.type('Its name', 'Black hole')
    await s.tap('Save')
    expect(all(s, 'h1')).toEqual(['Black hole'])
    expect(s.text()).toContain('Also called: Black holes')
    await s.tapLabel('Remove the connection to Stars')
    expect(s.text()).toContain('Both stay on your map.')
    await s.tap('Take it away')
    expect(all(s, '.conn h3')).toEqual(['Part of', 'Parts'])
    await s.tapLabel('Remove this subject')
    expect(s.text()).toContain('Remove Black hole? This also removes your notes. What is part of it stays on your map.')
    await s.tap('Remove it')
    expect(s.text()).toContain('Side trips')
    expect(s.has('Event horizon')).toBe(true)
    expect(s.has('Black hole')).toBe(false)
    await s.unmount()
  })

  it('"Same as" asks, makes two into one, and is refused where one would be inside itself', async () => {
    const { s } = await reading(db())
    await s.tap('Connect')
    await s.type('Connect Black holes to', 'Event horizon')
    await s.tap('Same as')
    expect(s.text()).toContain("They can't be one.")
    await s.type('Connect Black holes to', 'Collapsar')
    await s.tap('Same as')
    expect(s.text()).toContain('Also called: Collapsar')
    await tapWord(s, 'gravity')
    await s.tap('Just related')
    await s.tap('Keep reading')
    await s.tap('Connect')
    await s.type('Connect Black holes to', 'Gravity')
    await s.tap('Same as')
    expect(s.text()).toContain('These two will become one. All marks, notes and links are kept.')
    await s.tap('Make them one')
    expect(s.text()).toContain('Also called: Collapsar, Gravity')
    await s.unmount()
  })
})
