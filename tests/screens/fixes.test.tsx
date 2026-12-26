import { act } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { Store } from '../../src/storage/store'
import { clock, mount, settle } from '../helpers/screen'
import { packs } from '../helpers/world'

let n = 0
const db = () => `screens-fixes-${++n}`
const at = (iso: string) => { clock.now = new Date(iso) }

async function show(state: 'visible' | 'hidden') {
  await act(async () => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await settle()
}

describe('screen fixes', () => {
  beforeEach(() => at('2026-12-28T10:00:00+05:30'))

  it('works out the day again when the app comes back on the screen', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    expect(s.text()).toContain('64 days left')
    at('2026-12-30T08:00:00+05:30')
    await show('visible')
    expect(s.text()).toContain('62 days left')
    at('2026-12-31T08:00:00+05:30')
    await act(async () => { window.dispatchEvent(new Event('focus')) })
    await settle()
    expect(s.text()).toContain('61 days left')
    await s.unmount()
  })

  it('does not count the time the app was in the background', async () => {
    const name = db()
    const s = await mount(name, packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Start')
    at('2026-12-28T10:01:00+05:30')
    await show('hidden')
    at('2026-12-28T11:01:00+05:30')
    await show('visible')
    at('2026-12-28T11:01:30+05:30')
    await s.unmount()
    const st = await Store.open(() => new Date(), name)
    const b = await st.backup()
    st.close()
    expect(b.records.filter((r) => r.t === 'session').reduce((sum, r) => sum + (r.t === 'session' ? r.seconds : 0), 0)).toBe(90)
  })

  it("an exam's line shows the person's own day, and Checked on sits under the link", async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Map')
    expect(s.text()).toContain("How you'll know: 90 minutes, on a computer, 300 marks, on Tue 2 Mar 2027.")
    const sources = [...s.el.querySelectorAll('.about .source')]
    expect(sources.length).toBeGreaterThan(0)
    for (const src of sources) {
      expect(src.textContent).not.toContain('. Checked on')
      expect(src.innerHTML).toMatch(/<br>Checked on \w{3} \d+ \w{3} \d{4}\.$/)
    }
    await s.tap('Edit')
    await s.type('By when?', '2027-03-20')
    await s.tap('Save')
    expect(s.text()).toContain("How you'll know: 90 minutes, on a computer, 300 marks, on Sat 20 Mar 2027.")
    await s.unmount()
  })
})
