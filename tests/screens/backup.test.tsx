import { act } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { Store } from '../../src/storage/store'
import { clock, mount, settle, type Screen } from '../helpers/screen'
import { packs } from '../helpers/world'

let n = 0
const db = () => `screens-backup-${++n}`

async function choose(s: Screen, text: string) {
  const input = s.el.querySelector('input[type="file"]') as HTMLInputElement
  const file = new File([text], 'backup.json', { type: 'application/json' })
  await act(async () => {
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await settle(10)
}

describe('backup on the real screens', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T19:30:00+05:30') })

  it('backs up, refuses a damaged file, restores, and undoes the restore', async () => {
    const downloads: string[] = []
    const realClick = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) { downloads.push(this.download) }
    const name = db()
    const s = await mount(name, packs)
    await s.tapStarting('CUET PG 2027')
    expect(s.text()).toContain('Last backup: never')
    await s.tap('Back up')
    await settle(10)
    expect(downloads).toEqual(['study-studio-backup-2026-12-28-1930.json'])
    expect(s.text()).toContain('Last backup: Mon 28 Dec')

    const store = await Store.open(() => new Date(), name)
    const mine = JSON.stringify(await store.backup())
    store.close()
    const other = await Store.open(() => new Date(), db())
    const empty = JSON.stringify(await other.backup())
    other.close()

    await s.tap('Restore a backup')
    await choose(s, '{"app": "study-studio-fresh", "for')
    expect(s.text()).toContain('This file is damaged, so nothing was changed.')
    expect(s.text()).toContain('CUET PG 2027')

    await choose(s, empty)
    expect(s.text()).toContain('On this device')
    expect(s.text()).toContain('In the file')
    expect(s.text()).toContain('Subjects: 0. Theory done: 0. Marks: 0. Last change: none.')
    await s.tap("Replace what's here")
    expect(s.text()).toContain('Why do you want to learn this?')
    expect(s.has('Undo the restore')).toBe(true)
    await s.tap('Restore a backup')
    await choose(s, mine)
    await s.tap("Replace what's here")
    expect(s.text()).toContain('Undo the restore')
    await s.tap('Undo the restore')
    expect(s.text()).toContain('Why do you want to learn this?')
    HTMLAnchorElement.prototype.click = realClick
    await s.unmount()
  })
})
