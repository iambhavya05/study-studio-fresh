import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { addFromText, newObjective, startSubject } from '../../src/rules/apply'
import { indexOf } from '../../src/rules/index'
import { emptyWorld } from '../../src/rules/types'
import { seed, worldOf } from '../helpers/map'
import { all, wellMade } from '../helpers/practicescreen'
import { clock, mount, type Screen } from '../helpers/screen'
import { cuet, mark, MON, sid } from '../helpers/world'

let n = 0
const db = () => `screens-answer-${++n}`
const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8')
const ANSWER = read('tests/ai-answer.txt')
let copied = ''

/** Accounts on the screen, studied today, with "Break this down" open. */
async function breaking(name: string, more = ''): Promise<Screen> {
  await seed(name, (id) => {
    const o = newObjective(emptyWorld(), id, { words: "run a school's accounts myself", kind: 'do' })
    const s = startSubject(o.world, id, o.objective, 'Accounts')
    return mark(more ? addFromText(s.world, id, more, s.subject) : s.world, s.subject, MON)
  })
  const w = await worldOf(name)
  const s = await mount(name, [], `#/subject/${sid(w, 'Accounts')}`)
  await s.tap('Break this down')
  return s
}
const ticks = (s: Screen) => [...s.el.querySelectorAll<HTMLInputElement>('.preview input[type="checkbox"]')].map((b) => [b.getAttribute('aria-label'), b.checked])

describe("breaking a subject down with any AI", () => {
  beforeEach(() => {
    clock.now = new Date('2026-12-28T10:00:00+05:30')
    copied = ''
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { copied = t } }, configurable: true })
  })

  it('copies the question, reads the answer, and saves nothing until "Add the ticked ones"', async () => {
    const name = db()
    const s = await breaking(name)
    await s.tap('Copy a question for any AI')
    expect(`${copied}\n`).toBe(read('tests/ai-question.txt'))
    expect(s.text()).toContain('Copied. Paste it into any AI chat, then paste its answer here.')
    await s.type("The AI's answer", ANSWER)
    await s.tap('Check')
    expect(ticks(s)).toEqual([['Cash book', true], ['Receipts and vouchers', true], ['Bank reconciliation', true], ['Trial balance', true], ['Bank charges', false], ['Ledger', false]])
    expect(s.text()).toContain('Also mentioned')
    expect(s.text()).toContain('Every rupee in or out is written here first.')
    expect(s.text()).toContain('Line 24: "Final accounts" isn\'t on your map, so Trial balance goes under Accounts.')
    expect(s.text()).toContain('Line 25: "LEVEL" wasn\'t understood, so it was left out.')
    expect(s.text()).toContain("Trial balance needs Ledger, which isn't on your map yet.")
    expect(wellMade(s)).toEqual([])
    expect(indexOf(await worldOf(name)).all('subject').length).toBe(1)
    await s.tap('Add the ticked ones')
    expect(indexOf(await worldOf(name)).all('suggested').length).toBe(4)
    expect(s.text()).toContain('Suggested')
    await s.tap('Today')
    expect(s.text()).toContain('Recall: 1 of 1 tried so far')
    expect(s.text()).toContain('Nothing new on your map.')
    await s.tap('Map')
    expect(all(s, 'section[aria-label="Suggested"] .name')).toEqual(['Cash book', 'Receipts and vouchers', 'Bank reconciliation', 'Trial balance'])
    expect(s.hasLabel('Theory done: Cash book')).toBe(false)
    await s.tapLabel('Remove Trial balance')
    await s.tap('Remove it')
    await s.tap('Cash book')
    expect(s.has('Start')).toBe(false)
    expect(s.has('Accept')).toBe(true)
    await s.tap('Map')
    await s.tap('Accept all')
    expect(s.hasLabel('Theory done: Cash book')).toBe(true)
    await s.tap('Today')
    expect(s.el.querySelector('.card h2')?.textContent).toBe('Cash book')
    expect(s.text()).toContain('Recall: 1 of 4 tried so far')
    await s.unmount()
  })

  it('shows the text where the phone will not copy, keeps a pasted answer, and "Write them myself" goes back', async () => {
    const name = db()
    let s = await breaking(name)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('No') } }, configurable: true })
    await s.tap('Copy a question for any AI')
    expect(`${(s.el.querySelector('[aria-label="The question for any AI"]') as HTMLTextAreaElement).value}\n`).toBe(read('tests/ai-question.txt'))
    await s.type("The AI's answer", 'SUBJECT: Led')
    const address = window.location.hash
    await s.unmount()
    s = await mount(name, [], address)
    expect(s.value("The AI's answer")).toBe('SUBJECT: Led')
    await s.tap('Check')
    expect(s.text()).toContain("There's no MAP START in this answer, so all of it was read.")
    await s.tap('Go back')
    await s.tap('Write them myself')
    await s.type('Break this down', 'Ledger')
    await s.tap('Check')
    expect(s.text()).toContain('New: Ledger.')
    await s.unmount()
  })

  it('SAME AS with a subject on the map offers to make them one, not ticked, in an answer and in typed text', async () => {
    const name = db()
    const s = await breaking(name, 'Ledger')
    await s.tap('Copy a question for any AI')
    await s.type("The AI's answer", 'MAP START\nSUBJECT: Books of account\nPART OF: Accounts\nSAME AS: Ledger\nWHY: x\nMAP END')
    await s.tap('Check')
    expect(ticks(s)).toEqual([['Books of account', true], ['Make Books of account and Ledger one', false]])
    expect(s.text()).toContain('These two will become one.')
    await s.tapLabel('Make Books of account and Ledger one')
    await s.tap('Add the ticked ones')
    let ix = indexOf(await worldOf(name))
    expect([ix.all('subject').length, ix.otherNames(ix.find('Ledger') as string), ix.all('suggested').length]).toEqual([2, ['Books of account'], 0])
    await s.tap('Break this down')
    await s.type('Break this down', 'Day book\n  SAME AS: Ledger')
    await s.tap('Check')
    expect(ticks(s)).toEqual([['Make Day book and Ledger one', false]])
    await s.tap('Add')
    ix = indexOf(await worldOf(name))
    expect(ix.all('subject').length).toBe(3)
    await s.unmount()
  })

  it('is there for an objective too, and never for news', async () => {
    const s = await mount(db(), [cuet])
    await s.tapStarting(cuet.name)
    await s.tap('Map')
    await s.tap('Add subjects')
    await s.tap('Copy a question for any AI')
    expect(copied).toContain(`Break "${cuet.name}" into the few subjects I need next.`)
    await s.tapLabel('Show the parts of Current affairs')
    await s.tap('News: national')
    await s.tap('Break this down')
    expect(s.has('Copy a question for any AI')).toBe(false)
    await s.unmount()
  })
})
