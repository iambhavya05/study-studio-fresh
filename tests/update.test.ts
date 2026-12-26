import { describe, expect, it } from 'vitest'
import { applyUpdate, watchForUpdates } from '../src/parts/update'

// A new version arriving, as the browser reports it.

class Worker extends EventTarget {
  told: unknown[] = []
  constructor(public state: string) { super() }
  postMessage(m: unknown) { this.told.push(m) }
  become(state: string) { this.state = state; this.dispatchEvent(new Event('statechange')) }
}
class Registration extends EventTarget {
  waiting: Worker | null = null
  installing: Worker | null = null
  arrive(w: Worker) { this.installing = w; this.dispatchEvent(new Event('updatefound')) }
}
function browser(reg: Registration, controlled = true) {
  const sw = Object.assign(new EventTarget(), {
    controller: controlled ? new Worker('activated') : null,
    asked: [] as string[],
    register: async (file: string) => { sw.asked.push(file); return reg },
  })
  return sw
}
const settle = () => new Promise((r) => setTimeout(r, 5))
const watch = async (sw: ReturnType<typeof browser>) => {
  const seen = { ready: 0 }
  watchForUpdates(() => { seen.ready++ }, sw as unknown as ServiceWorkerContainer)
  await settle()
  return seen
}

describe('a new version of the app', () => {
  it('is announced when it arrives while the app is open, and only then', async () => {
    const reg = new Registration()
    const sw = browser(reg)
    const seen = await watch(sw)
    expect(sw.asked[0]).toMatch(/sw\.js$/)
    const w = new Worker('installing')
    reg.arrive(w)
    expect(seen.ready).toBe(0)
    w.become('installed')
    expect(seen.ready).toBe(1)
  })

  it('is announced when it was already on its way as the app opened, or already waiting', async () => {
    const reg = new Registration()
    reg.installing = new Worker('installing')
    const seen = await watch(browser(reg))
    reg.installing.become('installed')
    expect(seen.ready).toBe(1)
    const later = new Registration()
    later.waiting = new Worker('installed')
    expect((await watch(browser(later))).ready).toBe(1)
  })

  it('is not announced on the very first visit', async () => {
    const reg = new Registration()
    const seen = await watch(browser(reg, false))
    const w = new Worker('installing')
    reg.arrive(w)
    w.become('installed')
    expect(seen.ready).toBe(0)
  })

  it('takes over only when the person taps "Update", and only then does the page reload, once', async () => {
    const reg = new Registration()
    const sw = browser(reg)
    await watch(sw)
    const w = new Worker('installing')
    reg.arrive(w)
    w.become('installed')
    let reloads = 0
    sw.dispatchEvent(new Event('controllerchange'))
    expect([reloads, w.told]).toEqual([0, []])
    applyUpdate(sw as unknown as ServiceWorkerContainer, () => { reloads++ })
    expect([reloads, w.told]).toEqual([0, [{ type: 'SKIP_WAITING' }]])
    sw.dispatchEvent(new Event('controllerchange'))
    sw.dispatchEvent(new Event('controllerchange'))
    expect(reloads).toBe(1)
  })
})
