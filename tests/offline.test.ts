// @vitest-environment node
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, resolveConfig } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Phone } from './helpers/worker'

// The app as GitHub Pages serves it, on a phone that has just installed it.
const root = process.cwd()
const SITE = 'https://someone.github.io/my-study/'
const OTHER = 'other-app-precache-v2-https://someone.github.io/other/'

let tmp = ''
let phone: Phone
let start = ''
let files: string[] = []
const repository = process.env.GITHUB_REPOSITORY

describe('the app on a phone that has just installed it', () => {
  beforeAll(async () => {
    tmp = mkdtempSync(join(tmpdir(), 'study-studio-offline-'))
    for (const name of readdirSync(root)) if (!['node_modules', 'dist', '.git'].includes(name)) cpSync(join(root, name), join(tmp, name), { recursive: true })
    symlinkSync(join(root, 'node_modules'), join(tmp, 'node_modules'), 'dir')
    process.env.GITHUB_REPOSITORY = 'someone/my-study'
    await build({ root: tmp, configFile: join(tmp, 'vite.config.ts'), logLevel: 'error' })
    const dist = join(tmp, 'dist')
    phone = new Phone(SITE, (path) => (existsSync(join(dist, path)) ? new Uint8Array(readFileSync(join(dist, path))) : undefined))
    phone.caches.set(OTHER, new Map([['https://someone.github.io/other/index.html', new Response('Another app')]]))
    await phone.install()
    const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8')) as { start_url: string; scope: string; icons: { src: string }[] }
    expect(manifest.scope).toBe('/my-study/')
    start = manifest.start_url
    files = ['manifest.webmanifest', ...manifest.icons.map((i) => i.src)]
  }, 180000)

  afterAll(() => {
    if (repository === undefined) delete process.env.GITHUB_REPOSITORY
    else process.env.GITHUB_REPOSITORY = repository
    rmSync(tmp, { recursive: true, force: true })
  })

  it('opens with no internet the first time, with every file it asks for', async () => {
    phone.online = false
    phone.asked.length = 0
    const page = await phone.open(start)
    expect(page).toContain('<div id="root">')
    const asked = [...page.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])
    expect(asked.some((f) => f.startsWith('/my-study/assets/') && f.endsWith('.js'))).toBe(true)
    for (const file of [...asked, ...files]) expect((await phone.open(file, false)).length).toBeGreaterThan(0)
    expect(phone.asked).toEqual([])
    phone.online = true
  })

  it('has the worker for books and its helper files with no internet', async () => {
    phone.online = false
    phone.asked.length = 0
    const folder = readdirSync(join(tmp, 'dist', 'pdfjs'))
    expect(folder.length).toBe(1)
    const list = (at: string): string[] => readdirSync(join(tmp, 'dist', at), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? list(`${at}/${f.name}`) : [`${at}/${f.name}`]))
    const helpers = list(`pdfjs/${folder[0]}`)
    expect(helpers).toContain(`pdfjs/${folder[0]}/pdf.worker.min.mjs`)
    // The app asks for them there, under its own base path.
    const code = readdirSync(join(tmp, 'dist', 'assets')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(tmp, 'dist', 'assets', f), 'utf8')).join('\n')
    expect(code).toContain('/my-study/pdfjs/')
    for (const f of helpers) expect((await phone.open(`/my-study/${f}`, false)).length).toBeGreaterThan(0)
    expect(phone.asked).toEqual([])
    phone.online = true
  })

  it("keeps its files under its own name, and leaves another app's alone", async () => {
    const own = [...phone.caches.keys()].filter((name) => name !== OTHER)
    expect(own.length).toBeGreaterThan(0)
    expect(own.filter((name) => !name.startsWith('study-studio-fresh'))).toEqual([])
    expect(phone.caches.get(OTHER)?.size).toBe(1)
  })

  it('a new version waits until the person asks for it', async () => {
    expect(phone.tookOver).toBe(0)
    await phone.tell({ type: 'SKIP_WAITING' })
    expect(phone.tookOver).toBe(1)
  })

  it("takes its address from the repository's name, and is / on a computer", async () => {
    const base = async () => (await resolveConfig({ root: tmp, configFile: join(tmp, 'vite.config.ts'), configLoader: 'runner', logLevel: 'error' }, 'build')).base
    expect(await base()).toBe('/my-study/')
    delete process.env.GITHUB_REPOSITORY
    expect(await base()).toBe('/')
  })
})
