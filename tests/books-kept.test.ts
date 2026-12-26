// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { addFile, listKept, removeFile } from '../src/rules/books/files'
import { booksOf } from '../src/rules/books'
import { fingerprint, kindOfFile, plainName } from '../src/storage/files'
import { Store } from '../src/storage/store'

let count = 0
const bytes = (size: number, seed = 0) => new Blob([new Uint8Array(size).map((_, i) => (i * 7 + seed) % 256)])
const info = (print: string, size: number, name = 'Book') => ({ print, name, kind: 'pdf' as const, type: 'application/pdf', size })

describe('files on this device', () => {
  it("a file's fingerprint is made of its size and its first and last 64 KB, and only those are read", async () => {
    const parts = [bytes(65536, 1), bytes(1_000_000, 2), bytes(65536, 3)]
    const a = await fingerprint(new Blob(parts))
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(await fingerprint(new Blob([parts[0], bytes(1_000_000, 9), parts[2]]))).toBe(a)
    expect(await fingerprint(new Blob([parts[0], bytes(1_000_001, 2), parts[2]]))).not.toBe(a)
    expect(await fingerprint(new Blob([bytes(65536, 4), parts[1], parts[2]]))).not.toBe(a)
    expect(await fingerprint(new Blob([parts[0], parts[1], bytes(65536, 5)]))).not.toBe(a)
    let read = 0
    const big = new Blob(parts)
    const watched = { size: big.size, slice: (from = 0, to = big.size) => { read += to - from; return big.slice(from, to) } } as unknown as Blob
    expect(await fingerprint(watched)).toBe(a)
    expect(read).toBe(2 * 65536)
  })

  it('is kept whole and unchanged, stays out of the backup, and goes with its record', async () => {
    const name = `kept-${++count}`
    const blob = bytes(200_000)
    const print = await fingerprint(blob)
    let s = await Store.open(() => new Date('2026-12-28T10:00:00Z'), name)
    await s.keep({ ...info(print, blob.size), blob })
    await s.save(addFile(s.world, s.newId, info(print, blob.size)).world)
    s.close()
    s = await Store.open(() => new Date('2026-12-28T10:00:00Z'), name)
    const back = await s.file(print)
    expect(back?.size).toBe(200_000)
    expect(new Uint8Array(await (back as Blob).arrayBuffer())).toEqual(new Uint8Array(await blob.arrayBuffer()))
    expect(JSON.stringify(await s.backup()).length).toBeLessThan(2000)
    const file = booksOf(s.world).files[0].id
    await s.save(removeFile(s.world, s.newId, file))
    expect([await s.file(print), s.kept.size, booksOf(s.world).files.length]).toEqual([undefined, 0, 0])
    s.close()
  })

  it('a restore never takes a file off the device', async () => {
    const s = await Store.open(() => new Date('2026-12-28T10:00:00Z'), `kept-${++count}`)
    const empty = await s.backup()
    const blob = bytes(1000, 4)
    const print = await fingerprint(blob)
    await s.keep({ ...info(print, 1000, 'Mine'), blob })
    await s.save(addFile(s.world, s.newId, info(print, 1000, 'Mine')).world)
    await s.restore(empty)
    expect(booksOf(s.world).files.length).toBe(0)
    await s.save(listKept(s.world, s.newId, [...s.kept.values()]))
    expect(booksOf(s.world).name(booksOf(s.world).files[0].id)).toBe('Mine')
    expect((await s.file(print))?.size).toBe(1000)
    s.close()
  })

  it('knows a PDF and a picture by what the phone says, or by the end of the name', () => {
    expect(kindOfFile({ name: 'a.PDF', type: '' })).toEqual({ kind: 'pdf', type: 'application/pdf' })
    expect(kindOfFile({ name: 'photo', type: 'image/webp' })).toEqual({ kind: 'picture', type: 'image/webp' })
    expect(kindOfFile({ name: 'a.jpg', type: '' })).toEqual({ kind: 'picture', type: 'image/jpeg' })
    expect(kindOfFile({ name: 'a.docx', type: 'application/x' })).toBe(undefined)
    expect([plainName('Law of torts.pdf'), plainName('.pdf'), plainName('v1.2 notes')]).toEqual(['Law of torts', '.pdf', 'v1.2 notes'])
  })
})
