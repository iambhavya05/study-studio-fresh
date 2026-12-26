import { beforeEach, describe, expect, it } from 'vitest'
import { clock, mount, type Screen } from '../helpers/screen'
import { packs } from '../helpers/world'

let n = 0
const db = () => `screens-map-${++n}`

async function bothExams(): Promise<Screen> {
  const s = await mount(db(), packs)
  await s.tapStarting('CUET PG 2027')
  await s.tap('Another objective')
  await s.tapStarting('NLSAT-LLB 2027')
  return s
}

const counts = (s: Screen) => [...s.el.querySelectorAll('.objective p')].map((p) => p.textContent ?? '')

describe('the Map and theory on the real screens', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('ticks theory, ticks all, and keeps recall apart', async () => {
    const s = await bothExams()
    expect(s.text()).toContain('Theory: 0 of 41 done')
    expect(s.text()).toContain('Recall: 0 of 41 tried')
    expect(s.text().indexOf('Theory: 0 of 41 done')).toBeLessThan(s.text().indexOf('Recall: 0 of 41 tried'))
    await s.tap('Map')
    expect(s.text()).toContain('CUET PG 2027')
    expect(s.text()).toContain('NLSAT-LLB 2027')
    await s.tap('CUET PG 2027')
    expect(s.text()).toContain("Tick the theory you've read, here or anywhere else.")
    expect(s.text()).toContain('About this exam')
    await s.tapLabel('Show the parts of Constitution of India')
    await s.tapLabel('Theory done: Fundamental Rights')
    expect(counts(s)).toContain('Theory: 1 of 41 done')
    expect(s.text()).toContain('Theory done')
    await s.tap('Today')
    expect(s.el.querySelector('.card h2')?.textContent).toBe('News: national')
    expect(s.text()).toContain('Recall: 0 of 41 tried')
    await s.tap('Map')
    await s.tap('NLSAT-LLB 2027')
    expect(counts(s)).toContain('Theory: 1 of 32 done')
    await s.tap('Map')
    await s.tap('CUET PG 2027')
    await s.tapLabel('Show the parts of Constitution of India')
    await s.tapLabel('Tick all in Constitution of India')
    expect(s.text()).toContain('Mark the theory of 2 subjects as done?')
    await s.tap('Mark them done')
    expect(counts(s)).toContain('Theory: 3 of 41 done')
    await s.tapLabel('Show the parts of Current affairs')
    expect(s.hasLabel('Theory done: News: legal')).toBe(false)
    expect(s.hasLabel('Tick all in Current affairs')).toBe(false)
    await s.tapLabel('Tick all in General studies and aptitude')
    expect(s.text()).toContain('Mark the theory of 23 subjects as done?')
    await s.tap('Go back')
    await s.unmount()
  })

  it('a subject with notes reads, its row says so, and a tick taken back leaves it Reading', async () => {
    const s = await bothExams()
    await s.tap('Map')
    await s.tap('CUET PG 2027')
    await s.tapLabel('Show the parts of Quantitative reasoning')
    await s.tap('Algebra')
    expect(s.text()).toContain('Part of Quantitative reasoning, for CUET PG 2027.')
    await s.type('Notes', 'Two rules for brackets')
    expect(s.text()).toContain('Reading theory')
    await s.tap('Done')
    expect(s.text()).toContain('Theory done')
    await s.tap('Reading')
    expect(s.text()).toContain('Reading theory')
    await s.tap('Not started')
    expect(s.text()).toContain('Theory not started')
    await s.unmount()
  })

  it('changes the paper and back, keeping the counts', async () => {
    const s = await bothExams()
    await s.tap('Map')
    await s.tap('CUET PG 2027')
    await s.tap('Change')
    await s.tap('General paper')
    expect(counts(s)).toContain('Recall: 0 of 18 tried')
    await s.tap('Change')
    await s.tap('LL.B. (three-year)')
    expect(counts(s)).toContain('Recall: 0 of 41 tried')
    await s.unmount()
  })
})

describe('a question for any AI', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('copies the text, adds the answer under "Not checked", and is not on News: legal', async () => {
    let copied = ''
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { copied = t } }, configurable: true })
    const s = await bothExams()
    await s.tap('Map')
    await s.tap('CUET PG 2027')
    await s.tapLabel('Show the parts of Constitution of India')
    await s.tap('Fundamental Rights')
    await s.tap('Start')
    await s.tap('Read first')
    await s.tap('Copy a question for any AI')
    expect(copied.startsWith("I'm learning Fundamental Rights. Part of Constitution of India, for CUET PG 2027. Why I'm learning: CUET PG 2027.")).toBe(true)
    expect(s.text()).toContain('Copied. Paste it into any AI chat, then paste its answer here.')
    await s.type("The AI's answer", 'They protect equality, freedom and more.')
    await s.tap('Add to my notes')
    expect(s.text()).toContain('From an AI. Not checked.')
    expect(copied).not.toContain('equality')
    await s.tap("I've checked this")
    expect(s.text()).toContain('From an AI. Checked by me.')
    await s.tap('Map')
    await s.tap('CUET PG 2027')
    await s.tapLabel('Show the parts of Current affairs')
    await s.tap('News: legal')
    await s.tap('Start')
    await s.tap('Read first')
    expect(s.has('Copy a question for any AI')).toBe(false)
    expect(s.text()).toContain('Landmark judgment summaries (Supreme Court of India)')
    expect(s.text()).toContain('Government press releases (Press Information Bureau)')
    await s.unmount()
  })
})
