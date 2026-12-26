import { createContext, runInContext } from 'node:vm'

// Just enough of a phone's browser to run the app's real service worker: the web, which can be switched off, and the caches.

class ExtendableEvent {
  readonly waits: Promise<unknown>[] = []
  constructor(readonly type: string, readonly data?: unknown) {}
  waitUntil(work: Promise<unknown>) { this.waits.push(work) }
}
class FetchEvent extends ExtendableEvent {
  answer?: Promise<Response>
  constructor(readonly request: Request) { super('fetch') }
  respondWith(answer: Promise<Response>) { this.answer = Promise.resolve(answer) }
}
type Listener = (event: ExtendableEvent) => void

export class Phone {
  online = true
  /** What was asked of the web. */
  readonly asked: string[] = []
  readonly caches = new Map<string, Map<string, Response>>()
  /** How often the new version took over by itself. */
  tookOver = 0
  private readonly listeners = new Map<string, Listener[]>()

  /** site is the app's address. read gives a file of the build, or nothing. */
  constructor(private readonly site: string, private readonly read: (path: string) => Uint8Array<ArrayBuffer> | undefined) {}

  private file(address: string): Uint8Array<ArrayBuffer> | undefined {
    const url = new URL(address, this.site)
    return url.href.startsWith(this.site) ? this.read(url.pathname.slice(new URL(this.site).pathname.length) || 'index.html') : undefined
  }

  private async web(address: string): Promise<Response> {
    this.asked.push(address)
    if (!this.online) throw new TypeError('Failed to fetch')
    const body = this.file(address)
    return new Response(body ?? '', { status: body ? 200 : 404 })
  }

  private cache(name: string) {
    const kept = this.caches.get(name) ?? new Map<string, Response>()
    this.caches.set(name, kept)
    const key = (r: Request | string) => (typeof r === 'string' ? new URL(r, this.site).href : r.url)
    return {
      put: async (r: Request | string, answer: Response) => { kept.set(key(r), new Response(await answer.arrayBuffer(), { status: answer.status })) },
      match: async (r: Request | string) => kept.get(key(r))?.clone(),
      keys: async () => [...kept.keys()].map((url) => new Request(url)),
      delete: async (r: Request | string) => kept.delete(key(r)),
    }
  }

  /** The first visit: the service worker is loaded, installed and starts. */
  async install(): Promise<void> {
    const site = this.site
    class WorkerRequest extends Request {
      constructor(input: Request | string | URL, init?: RequestInit) { super(typeof input === 'string' ? new URL(input, site) : input, init) }
    }
    const text = (address: string) => new TextDecoder().decode(this.file(address))
    const scope: Record<string, unknown> = {
      location: new URL('sw.js', site), registration: { scope: site }, clients: { claim: async () => undefined },
      URL, Response, Headers, Request: WorkerRequest, ExtendableEvent, FetchEvent, console, setTimeout, clearTimeout,
      fetch: (r: Request | string) => this.web(typeof r === 'string' ? r : r.url),
      skipWaiting: async () => { this.tookOver++ },
      caches: {
        open: async (name: string) => this.cache(name), keys: async () => [...this.caches.keys()],
        has: async (name: string) => this.caches.has(name), delete: async (name: string) => this.caches.delete(name),
        match: async (r: Request | string, { cacheName }: { cacheName: string }) => this.cache(cacheName).match(r),
      },
      addEventListener: (type: string, listener: Listener) => { this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]) },
      removeEventListener: () => undefined,
      importScripts: (...files: string[]) => { for (const f of files) runInContext(text(f), context) },
    }
    scope.self = scope
    const context = createContext(scope)
    runInContext(text('sw.js'), context)
    await new Promise((r) => setTimeout(r, 0))
    await this.send(new ExtendableEvent('install'))
    await this.send(new ExtendableEvent('activate'))
  }

  /** Something the page tells the service worker. */
  tell(data: unknown): Promise<void> {
    return this.send(new ExtendableEvent('message', data))
  }

  private async send(event: ExtendableEvent): Promise<void> {
    for (const listener of this.listeners.get(event.type) ?? []) listener(event)
    for (let i = 0; i < event.waits.length; i++) await event.waits[i]
  }

  /** Opens a page (or asks for a file of it), by way of the service worker. */
  async open(address: string, page = true): Promise<string> {
    const request = new Request(new URL(address, this.site))
    if (page) Object.defineProperty(request, 'mode', { value: 'navigate' })
    const event = new FetchEvent(request)
    await this.send(event)
    const answer = await (event.answer ?? this.web(request.url))
    if (!answer.ok) throw new Error(`${address} isn't there`)
    return answer.text()
  }
}
