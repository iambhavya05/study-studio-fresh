import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { Store } from '../../src/storage/store'
import { chooseFile } from '../helpers/phone'
import { clock, mount, type Screen } from '../helpers/screen'
import { lighthouse, packs } from '../helpers/world'

let n = 0
const db = () => `screens-words-${++n}`
const mains = (s: Screen) => [...s.el.querySelectorAll('button.main')].map((b) => b.textContent)
const backup = async (name: string) => {
  const s = await Store.open(() => new Date(), name)
  const b = await s.backup()
  s.close()
  return JSON.stringify(b)
}

/** The name a screen reader gives a control. */
function nameOf(el: Element): string {
  const label = el.id ? [...document.querySelectorAll('label')].find((l) => l.htmlFor === el.id) : el.closest('label')
  return (el.getAttribute('aria-label') ?? '') || label?.textContent?.trim() || (/^(INPUT|TEXTAREA)$/.test(el.tagName) ? '' : el.textContent?.trim() ?? '')
}
const nameless = (s: Screen) => [...s.el.querySelectorAll('button, a, input, textarea, summary')].filter((e) => !nameOf(e)).map((e) => e.outerHTML)

describe('one main button on each view, and a name for everything', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('holds on every view, with its panels open', async () => {
    const name = db()
    const s = await mount(name, packs)
    const look = (main: string[]) => { expect([mains(s), nameless(s)]).toEqual([main, []]) }
    look(['Next'])
    await s.tap('Restore a backup')
    await chooseFile(s, await backup(db()))
    expect(s.has("Replace what's here")).toBe(true)
    look(['Next'])
    await s.tap("Keep what's here")
    await s.type('Why do you want to learn this?', 'clear NLSAT and learn')
    await s.tap('Next')
    look(['Use it'])
    await s.tap('Keep my own words')
    await s.tap('Change')
    look(['Next'])
    await s.tap('Next')
    await s.tap('Or type it')
    look(['Start'])
    await s.type('Your first subject', 'Accounts')
    await s.tap('Start')
    look(['Show my notes'])
    await s.tap('Read first')
    await s.tap('Copy a question for any AI')
    look(['Hide notes and answer'])
    await s.tap('Hide notes and answer')
    await s.tap('Show my notes')
    look([])
    await s.tap('Partly')
    await s.tap('Break this down')
    await s.type('Break this down', 'Cash book')
    await s.tap('Check')
    look(['Back to Today'])
    await s.tap('Add')
    await s.tapLabel('Tick all in Accounts')
    look(['Back to Today'])
    await s.tap('Back to Today')
    await s.tap('Restore a backup')
    await chooseFile(s, await backup(name))
    look(['Start'])
    await s.tap('Map')
    await s.tap('Edit')
    await s.tapLabel('Tick all in Accounts')
    await s.tap('Add subjects')
    await s.type('Add subjects', 'Tax')
    await s.tap('Check')
    expect(mains(s).length).toBeLessThanOrEqual(1)
    look(mains(s) as string[])
    await s.unmount()
  })
})

describe('words on the screen', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('a restore counts subjects, theory done and marks, and gives the last change, for both sides', async () => {
    const name = db()
    const s = await mount(name, [lighthouse])
    await s.tapStarting("Lighthouse Keeper's Certificate")
    await s.tap('Map')
    await s.tapLabel('Theory done: Statistics')
    await s.tap('Today')
    await s.tap('Restore a backup')
    await chooseFile(s, await backup(db()))
    const said = [...s.el.querySelectorAll('.compare h3, .compare p')].map((e) => e.textContent)
    expect(said).toEqual([
      'On this device', 'Subjects: 7. Theory done: 1. Marks: 0. Last change: Mon 28 Dec, 10:00.',
      'In the file', 'Subjects: 0. Theory done: 0. Marks: 0. Last change: none.',
    ])
    await s.unmount()
  })

  it('"Tick all" asks about one subject as one', async () => {
    const s = await mount(db(), [lighthouse])
    await s.tapStarting("Lighthouse Keeper's Certificate")
    await s.tap('Map')
    await s.tapLabel('Theory done: Fog')
    await s.tapLabel('Tick all in Weather')
    expect(s.text()).toContain('Mark the theory of 1 subject as done?')
    await s.tap('Mark it done')
    expect(s.hasLabel('Tick all in Weather')).toBe(false)
    await s.unmount()
  })

  it('a link typed without https:// is added, and what is no address is refused in words', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Map')
    await s.tap('General science')
    await s.type('Link address', 'my science book')
    await s.tap('Add link')
    expect(s.text()).toContain("This isn't a web address, so it wasn't added.")
    expect(s.value('Link address')).toBe('my science book')
    await s.type('Link address', 'www.example.org/rust')
    await s.type('Link name', 'Why iron rusts')
    await s.tap('Add link')
    const link = [...s.el.querySelectorAll('a')].find((a) => a.textContent === 'Why iron rusts')
    expect(link?.getAttribute('href')).toBe('https://www.example.org/rust')
    expect(s.text()).toContain('Theory not started')
    await s.unmount()
  })

  it('"Check" also names what is on the map and only named after a key', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Map')
    await s.tap('Add subjects')
    await s.type('Add subjects', 'Percentages\n  NEEDED BEFORE THIS: Arithmetic\nAlgebra\n  RELATED TO: Percentages; Nowhere')
    await s.tap('Check')
    expect(s.text()).toContain('New: Percentages.')
    expect(s.text()).toContain('Already on the map, and will be connected: Arithmetic, Algebra.')
    expect(s.text()).toContain('Line 4: "Nowhere" isn\'t in the text or on the map, so that connection was left out.')
    await s.unmount()
  })

  it('"Check" does not promise to connect what it has left out', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Map')
    await s.tap('Constitution of India')
    await s.tap('Break this down')
    await s.type('Break this down', 'Legal aptitude')
    await s.tap('Check')
    expect(s.text()).toContain('Nothing new.')
    expect(s.text()).toContain('Line 1: This would put "Legal aptitude" inside itself, so this place was left out.')
    expect(s.text()).not.toContain('Already on the map')
    await s.unmount()
  })

  it('a box says how to fill it to a screen reader too, and a date has a year of four figures', async () => {
    const s = await mount(db(), packs)
    expect(s.box('By when? (optional)').getAttribute('max')).toBe('9999-12-31')
    await s.tapStarting('CUET PG 2027')
    await s.tap('Map')
    await s.tap('Add subjects')
    const about = s.box('Add subjects').getAttribute('aria-describedby') ?? ''
    expect(s.el.querySelector(`[id="${about}"]`)?.textContent).toBe('One name on each line, or an indented outline.')
    await s.unmount()
  })

  it('there is no question for an AI on news, or on what the person adds under it', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Map')
    await s.tapLabel('Show the parts of Current affairs')
    await s.tap('News: national')
    await s.tap('Break this down')
    await s.type('Break this down', 'Union Budget')
    await s.tap('Check')
    await s.tap('Add')
    await s.tap('Union Budget')
    await s.tap('Start')
    await s.tap('Read first')
    expect(s.has('Copy a question for any AI')).toBe(false)
    expect(s.text()).toContain('Government press releases (Press Information Bureau)')
    expect(s.has('Done')).toBe(true)
    await s.unmount()
  })
})

describe('the page itself', () => {
  const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8')

  it('keeps what has the focus clear of the bar at the bottom', () => {
    const room = /html\s*\{[^}]*scroll-padding-bottom:\s*([\d.]+)rem/.exec(read('src/styles.css'))
    expect(Number(room?.[1] ?? 0)).toBeGreaterThanOrEqual(5)
  })

  it('keeps "isn\'t saved" in view while the person types further down', () => {
    expect(read('src/parts/Trouble.tsx')).toContain('className="banner trouble"')
    expect(read('src/styles.css')).toMatch(/\.trouble\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0/)
  })

  it('gives Yes, Partly and Not yet room on a narrow phone, and never splits a word in them', () => {
    const rule = /\.marks \.mark\s*\{([^}]*)\}/.exec(read('src/styles.css'))?.[1] ?? ''
    expect(rule).toMatch(/overflow-wrap:\s*normal/)
    expect(rule).toMatch(/padding:\s*[\d.]+rem 0\.[1-3]\d*rem/)
  })

  it('never breaks a word in a button, unless the word alone is wider than the screen', () => {
    expect(/^button\s*\{([^}]*)\}/m.exec(read('src/styles.css'))?.[1] ?? '').toMatch(/overflow-wrap:\s*break-word/)
  })

  it('keeps each word of the bar at the bottom whole, with four screens in it', () => {
    expect(/\.bar button\s*\{([^}]*)\}/.exec(read('src/styles.css'))?.[1] ?? '').toMatch(/white-space:\s*nowrap/)
  })

  it('says it is opening before the app itself has arrived, for a slow first load', () => {
    expect(read('index.html')).toMatch(/<div id="root">\s*<p[^>]*>Opening your study map\.<\/p>\s*<\/div>/)
  })
})
