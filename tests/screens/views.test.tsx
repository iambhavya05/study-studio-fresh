import { beforeEach, describe, expect, it } from 'vitest'
import { clock, mount, type Screen } from '../helpers/screen'
import { lighthouse, packs } from '../helpers/world'

let n = 0
const db = () => `screens-views-${++n}`
const all = (s: Screen, what: string) => [...s.el.querySelectorAll(what)].map((e) => e.textContent)
const rows = (s: Screen) => [...s.el.querySelectorAll('.conn')].map((c) => [c.querySelector('h3')?.textContent, ...[...c.querySelectorAll('button')].map((b) => b.textContent)])

async function both(name = db()): Promise<Screen> {
  const s = await mount(name, packs)
  await s.tapStarting('NLSAT-LLB 2027')
  await s.tap('Another objective')
  await s.tapStarting('CUET PG 2027')
  return s
}

describe('Today, line by line', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('has the soonest objective in front, and another only for the day it was chosen', async () => {
    const name = db()
    let s = await both(name)
    expect(all(s, 'h1')).toEqual(['CUET PG 2027'])
    await s.tap('Put another in front for today')
    await s.tap('NLSAT-LLB 2027')
    expect(all(s, 'h1')).toEqual(['NLSAT-LLB 2027'])
    expect(s.text()).toContain('118 days left')
    expect(all(s, '.counts span')).toEqual(['Theory: 0 of 32 done', 'Recall: 0 of 32 tried'])
    await s.tapStarting('Theory: 0 of 32 done')
    expect(all(s, 'h1')).toEqual(['NLSAT-LLB 2027'])
    expect(s.text()).toContain("Tick the theory you've read, here or anywhere else.")
    await s.tap('Map')
    expect(all(s, '.name.big')).toEqual(['NLSAT-LLB 2027', 'CUET PG 2027'])
    await s.unmount()
    clock.now = new Date('2026-12-29T10:00:00+05:30')
    s = await mount(name, packs)
    expect(all(s, 'h1')).toEqual(['CUET PG 2027'])
    await s.unmount()
  })

  it('says when there is nothing new, and offers "Add subjects" and "Another objective"', async () => {
    const s = await mount(db(), packs)
    await s.type('Why do you want to learn this?', 'fix a tap')
    await s.tap('Next')
    await s.tap('Next')
    await s.tap('tap')
    await s.tap('Start')
    await s.tap("I've tried it")
    await s.tap('Yes')
    await s.tap('Back to Today')
    expect(all(s, '.card p, .card button')).toEqual(['Nothing new on your map.', 'Add subjects', 'Another objective'])
    await s.tap('Add subjects')
    expect(all(s, 'h1')).toEqual(['fix a tap'])
    expect(s.has('Add subjects')).toBe(true)
    await s.unmount()
  })
})

describe('Subject, line by line', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('has its name, its WHY, a line for each open objective, and its connections', async () => {
    const s = await both()
    await s.tap('Map')
    await s.tap('CUET PG 2027')
    await s.tapLabel('Show the parts of Constitution of India')
    await s.tap('Fundamental Rights')
    expect(all(s, 'h1')).toEqual(['Fundamental Rights'])
    expect(all(s, '.why')).toEqual(['Background for legal news and essays. NLSAT expects no knowledge of law.'])
    expect(all(s, '.serve')).toEqual(['Part of Constitution of India, for CUET PG 2027.', 'Part of General awareness, for NLSAT-LLB 2027.'])
    expect(rows(s)).toEqual([['Part of', 'General awareness', 'Constitution of India'], ['Related to', 'Directive Principles']])
    await s.tap('Directive Principles')
    expect(s.text()).toContain('Also called: DPSP')
    await s.unmount()
  })

  it('shows what is needed before it, what it is needed for, and its parts', async () => {
    const s = await mount(db(), [lighthouse])
    await s.tapStarting("Lighthouse Keeper's Certificate")
    await s.tap('Map')
    await s.tap('Lenses')
    expect(rows(s)).toEqual([['Part of', 'Lamps'], ['Needed before this', 'Wicks']])
    await s.tap('Wicks')
    expect(rows(s)).toEqual([['Part of', 'Lamps'], ['Needed for', 'Lenses']])
    await s.tap('Lamps')
    expect(rows(s)).toEqual([['Part of', "Lighthouse Keeper's Certificate"], ['Parts', 'Lenses', 'Wicks']])
    await s.tap('Back to my objective')
    expect(s.text()).toContain('About this exam')
    await s.unmount()
  })

  it('has its question, with "Change"', async () => {
    const s = await mount(db(), [lighthouse])
    await s.tapStarting("Lighthouse Keeper's Certificate")
    await s.tap('Map')
    await s.tap('Fog')
    expect(all(s, '.question')).toEqual(['Explain Fog without notes.'])
    await s.tap('Change')
    await s.type('The question', 'What does fog do to a light?')
    await s.tap('Save')
    await s.tap('Start')
    expect(all(s, '.session .question')).toEqual(['What does fog do to a light?'])
    await s.unmount()
  })
})
