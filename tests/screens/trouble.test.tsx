import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Store } from '../../src/storage/store'
import { askedToKeep, blockedStorage, chooseFile, fullPhone } from '../helpers/phone'
import { clock, mount, settle } from '../helpers/screen'
import { packs } from '../helpers/world'

// What the screen says and does when the phone is full, storage is blocked, or something else is going on at the same time.

let n = 0
const db = () => `screens-trouble-${++n}`
const TRY = 'Write here, on paper, or say it aloud.'
const stored = async (name: string) => {
  const s = await Store.open(() => new Date(), name)
  const b = await s.backup()
  s.close()
  return b
}
const click = (el: HTMLElement, name: string) => ([...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === name) as HTMLButtonElement).click()

describe('when words cannot be saved', () => {
  let phone: ReturnType<typeof fullPhone> | undefined
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })
  afterEach(() => { phone?.end(); phone = undefined })

  it('a full phone is told on the screen, and "Try again" saves everything', async () => {
    const name = db()
    const s = await mount(name, packs)
    await s.tapStarting('NLSAT-LLB 2027')
    await s.tap('Start')
    phone = fullPhone()
    await s.type(TRY, 'The first paragraph says')
    expect(s.el.querySelector('[role="alert"]')?.textContent).toContain("Your last change isn't saved yet.")
    expect(s.value(TRY)).toBe('The first paragraph says')
    await s.tap('Try again')
    expect(s.has('Try again')).toBe(true)
    phone.room()
    await s.tap('Try again')
    expect(s.has('Try again')).toBe(false)
    expect((await stored(name)).records.some((r) => r.t === 'session' && r.written === 'The first paragraph says')).toBe(true)
    await s.unmount()
  })

  it('"Update" waits until everything is saved, because it starts with a reload', async () => {
    let updates = 0
    const s = await mount(db(), packs, '', { updateReady: true, onUpdate: () => { updates++ } })
    await s.tapStarting('CUET PG 2027')
    phone = fullPhone()
    await s.tap('Offer another')
    await s.tap('Update')
    expect(updates).toBe(0)
    phone.room()
    await s.tap('Update')
    expect(updates).toBe(1)
    await s.unmount()
  })

  it('storage that is blocked is explained, and the app opens once it is allowed', async () => {
    const blocked = blockedStorage()
    try {
      const s = await mount(db(), packs)
      expect(s.text()).toContain("Study Studio can't open what it keeps on this device.")
      blocked.allow()
      await s.tap('Try again')
      await settle(10)
      expect(s.text()).toContain('Why do you want to learn this?')
      await s.unmount()
    } finally {
      blocked.allow()
    }
  })

  it('a restore with no room changes nothing and says why', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    const empty = await stored(db())
    await s.tap('Restore a backup')
    await chooseFile(s, JSON.stringify(empty))
    phone = fullPhone()
    await s.tap("Replace what's here")
    expect(s.text()).toContain("This couldn't be put in place, so nothing was changed. The device may be full.")
    expect(s.el.querySelector('h1')?.textContent).toBe('CUET PG 2027')
    phone.room()
    await s.tap("Replace what's here")
    expect(s.text()).toContain('Why do you want to learn this?')
    await s.unmount()
  })
})

describe('backing up and restoring on the screen', () => {
  const realClick = HTMLAnchorElement.prototype.click
  const realUrl = URL.createObjectURL
  beforeEach(() => {
    clock.now = new Date('2026-12-28T10:00:00+05:30')
    HTMLAnchorElement.prototype.click = () => undefined
  })
  afterEach(() => {
    HTMLAnchorElement.prototype.click = realClick
    URL.createObjectURL = realUrl
  })

  it('a backup that could not be made does not count as one', async () => {
    const name = db()
    const s = await mount(name, packs)
    await s.tapStarting('CUET PG 2027')
    URL.createObjectURL = () => { throw new Error('No') }
    await s.tap('Back up')
    await settle(10)
    expect(s.text()).toContain("The backup couldn't be made. Try again.")
    expect(s.text()).toContain('Last backup: never')
    expect((await stored(name)).settings.some((r) => r.key === 'lastBackup')).toBe(false)
    await s.unmount()
  })

  it('a change made while a backup is being made is kept', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    const before = s.el.querySelector('.card h2')?.textContent
    await act(async () => { click(s.el, 'Back up') })
    await act(async () => { click(s.el, 'Offer another') })
    await settle(12)
    expect(s.text()).toContain('Last backup: Mon 28 Dec')
    expect(s.el.querySelector('.card h2')?.textContent).not.toBe(before)
    await s.unmount()
  })

  it('the file holds the day of the backup too', async () => {
    const files: Blob[] = []
    URL.createObjectURL = (b: Blob | MediaSource) => { files.push(b as Blob); return 'blob:here' }
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Back up')
    await settle(10)
    const b = JSON.parse(await files[0].text()) as { settings: { key: string; value: { day?: string; n?: number } }[]; records: { n: number }[] }
    const last = b.settings.find((r) => r.key === 'lastBackup')?.value
    expect(last?.day).toBe('2026-12-28')
    expect(last?.n).toBe(Math.max(...b.records.map((r) => r.n)))
    await s.unmount()
  })

  it('a file with something missing changes nothing, says why, and leaves the app working', async () => {
    const name = db()
    const s = await mount(name, packs)
    await s.tapStarting('CUET PG 2027')
    const b = await stored(name)
    delete (b.records.find((r) => r.t === 'name') as unknown as { text?: string }).text
    await s.tap('Restore a backup')
    await chooseFile(s, JSON.stringify(b))
    expect(s.text()).toContain('Something is missing from this file, so nothing was changed.')
    expect(s.has("Replace what's here")).toBe(false)
    expect(s.has('Offer another')).toBe(true)
    await s.unmount()
  })

  it('any file can be chosen, because some phones grey a backup out by its kind', async () => {
    const s = await mount(db(), packs)
    await s.tap('Restore a backup')
    expect(s.el.querySelector('input[type="file"]')?.hasAttribute('accept')).toBe(false)
    await s.unmount()
  })

  it('there is still a way to back up when every objective is closed', async () => {
    const s = await mount(db(), packs)
    expect(s.has('Back up')).toBe(false)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Map')
    await s.tap('Close this objective')
    await s.tap('Today')
    expect(s.text()).toContain('Why do you want to learn this?')
    expect(s.text()).toContain('Last backup: never')
    expect(s.has('Back up')).toBe(true)
    await s.unmount()
  })

  it('"Back up today." comes up after seven days, and a backup sends it away', async () => {
    const name = db()
    let s = await mount(name, packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Map')
    await s.tapLabel('Theory done: Environment')
    await s.unmount()
    clock.now = new Date('2027-01-04T10:00:00+05:30')
    s = await mount(name, packs)
    expect(s.text()).toContain('Back up today.')
    await s.tap('Back up')
    await settle(10)
    expect(s.text()).not.toContain('Back up today.')
    await s.unmount()
  })
})

it('asks the browser again to keep the data, each time the app starts, for as long as it says no', async () => {
  clock.now = new Date('2026-12-28T10:00:00+05:30')
  const name = db()
  let ask = askedToKeep(false)
  let s = await mount(name, packs)
  await s.tapStarting('CUET PG 2027')
  await s.tap('Map')
  await s.tapLabel('Theory done: Environment')
  expect(ask.count()).toBe(1)
  await s.unmount()
  s = await mount(name, packs)
  expect(ask.count()).toBe(2)
  await s.unmount()
  ask.end()
  ask = askedToKeep(true)
  s = await mount(name, packs)
  expect(ask.count()).toBe(0)
  await s.unmount()
  ask.end()
})
