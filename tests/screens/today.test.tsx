import { beforeEach, describe, expect, it } from 'vitest'
import { clock, mount } from '../helpers/screen'
import { packs } from '../helpers/world'

let n = 0
const db = () => `screens-today-${++n}`

describe('Today', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('offers each pack, nearest first, and never offers a picked exam again, by button or by name', async () => {
    const s = await mount(db(), packs)
    const text = s.text()
    expect(text.indexOf('CUET PG 2027, Tue 2 Mar 2027')).toBeGreaterThan(-1)
    expect(text.indexOf('CUET PG 2027, Tue 2 Mar 2027')).toBeLessThan(text.indexOf('NLSAT-LLB 2027, Sun 25 Apr 2027'))
    await s.tapStarting('CUET PG 2027')
    expect(s.text()).toContain('64 days left')
    await s.tap('Another objective')
    expect(s.has('CUET PG 2027, Tue 2 Mar 2027')).toBe(false)
    await s.type('Why do you want to learn this?', 'clear CUET PG for the three-year LL.B.')
    await s.tap('Next')
    expect(s.text()).not.toContain('Use CUET PG 2027?')
    expect(s.text()).toContain('This looks like: Pass an exam.')
    await s.unmount()
  })

  it('names a pack from the words, and "Offer another" puts one off until tomorrow', async () => {
    const s = await mount(db(), packs)
    await s.type('Why do you want to learn this?', 'clear NLSAT on 25 April')
    await s.tap('Next')
    expect(s.text()).toContain('Use NLSAT-LLB 2027? Its date, marking and syllabus are ready.')
    await s.tap('Use it')
    expect(s.el.querySelector('.card h2')?.textContent).toBe('Skimming a passage')
    await s.tap('Offer another')
    expect(s.el.querySelector('.card h2')?.textContent).not.toBe('Skimming a passage')
    expect(s.text()).toContain('This device only. Your phone and computer don\'t share anything yet.')
    await s.unmount()
  })

  it('shows "A new version is ready." and "Update" on Today only, and never reloads by itself', async () => {
    let updates = 0
    const s = await mount(db(), packs, '', { updateReady: true, onUpdate: () => { updates++ } })
    await s.tapStarting('CUET PG 2027')
    expect(s.text()).toContain('A new version is ready.')
    expect(updates).toBe(0)
    await s.tap('Map')
    expect(s.text()).not.toContain('A new version is ready.')
    await s.tap('Today')
    await s.tap('Update')
    expect(updates).toBe(1)
    await s.unmount()
  })
})
