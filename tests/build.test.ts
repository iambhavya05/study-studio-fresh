// @vitest-environment node
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { build } from 'vite'
import { describe, expect, it } from 'vitest'

// Tests run from the project folder.
const root = process.cwd()
const SKIP = new Set(['node_modules', 'dist', '.git'])

function files(dir: string, skip = SKIP): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (skip.has(name)) return []
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path, skip) : [path]
  })
}

describe('the build', () => {
  it('the project holds no picture files', () => {
    const pictures = files(root).map((f) => relative(root, f).split('\\').join('/'))
      .filter((f) => /\.(png|jpe?g|gif|webp|ico|svg|bmp)$/i.test(f) && f !== 'public/icon.svg')
    expect(pictures).toEqual([])
    expect(readFileSync(join(root, '.gitignore'), 'utf8')).toContain('public/icon.svg')
  })

  it('in a temporary copy, adding lighthouse.json to src/packs and building is enough for the first screen to offer it, and every app file is kept for use with no internet', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'study-studio-'))
    try {
      for (const name of readdirSync(root)) {
        if (!SKIP.has(name)) cpSync(join(root, name), join(tmp, name), { recursive: true })
      }
      symlinkSync(join(root, 'node_modules'), join(tmp, 'node_modules'), 'dir')
      cpSync(join(root, 'tests', 'packs', 'lighthouse.json'), join(tmp, 'src', 'packs', 'lighthouse.json'))
      await build({ root: tmp, configFile: join(tmp, 'vite.config.ts'), logLevel: 'error' })

      const dist = join(tmp, 'dist')
      const built = files(dist, new Set()).map((f) => relative(dist, f).split('\\').join('/'))
      const js = built.filter((f) => f.startsWith('assets/') && f.endsWith('.js')).map((f) => readFileSync(join(dist, f), 'utf8')).join('\n')
      expect(js).toContain('Lighthouse Keeper')
      expect(js).toContain('Why do you want to learn this?')

      const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8')) as { name: string; display: string; icons: { src: string; sizes: string; purpose?: string }[] }
      expect(manifest.name).toBe('Study Studio')
      expect(manifest.display).toBe('standalone')
      const sizes = manifest.icons.map((i) => i.sizes)
      expect(sizes).toContain('192x192')
      expect(sizes).toContain('512x512')
      expect(manifest.icons.some((i) => (i.purpose ?? '').includes('maskable'))).toBe(true)
      for (const i of manifest.icons) expect(built).toContain(i.src.replace(/^\.?\//, ''))

      const sw = readFileSync(join(dist, 'sw.js'), 'utf8')
      const appFiles = built.filter((f) => f !== 'sw.js' && !/^workbox-[\w-]+\.js$/.test(f))
      expect(appFiles.filter((f) => !sw.includes(`"${f}"`))).toEqual([])
      expect(sw).toContain('SKIP_WAITING')

      // The worker of pdfjs-dist and its four folders, whole, under the app's own path, and every one of them kept.
      const kept = join(root, 'node_modules', 'pdfjs-dist')
      const { version } = JSON.parse(readFileSync(join(kept, 'package.json'), 'utf8')) as { version: string }
      const helpers = ['cmaps', 'standard_fonts', 'wasm', 'iccs'].flatMap((folder) => {
        const all = files(join(kept, folder), new Set()).map((f) => relative(kept, f).split('\\').join('/'))
        expect(all.length).toBeGreaterThan(0)
        return all
      })
      for (const f of [...helpers, 'pdf.worker.min.mjs']) {
        expect(built).toContain(`pdfjs/${version}/${f}`)
        expect(sw).toContain(`"pdfjs/${version}/${f}"`)
      }
      // The library itself waits in a file of its own until a book is opened.
      const page = readFileSync(join(dist, 'index.html'), 'utf8')
      const first = [...page.matchAll(/assets\/[^"]+\.js/g)].map((m) => readFileSync(join(dist, m[0]), 'utf8')).join('\n')
      expect(first).toContain('Why do you want to learn this?')
      expect(first).not.toContain('getOptionalContentConfig')
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  }, 180000)
})
