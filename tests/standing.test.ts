import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))
const src = join(root, 'src')

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })
}

describe('standing rules from AGENTS.md', () => {
  it('no exam facts in src outside src/packs', () => {
    const found: string[] = []
    for (const file of files(src)) {
      const rel = relative(src, file).split('\\').join('/')
      if (rel.startsWith('packs/')) continue
      const text = readFileSync(file, 'utf8')
      for (const word of ['NLSAT', 'CUET', 'COQP', '0.25', '2027']) {
        if (text.includes(word)) found.push(`${rel}: ${word}`)
      }
    }
    expect(found).toEqual([])
  })

  it('no network calls in the app code', () => {
    const found: string[] = []
    for (const file of files(src)) {
      if (!/\.(ts|tsx)$/.test(file)) continue
      const text = readFileSync(file, 'utf8')
      for (const word of [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /EventSource/, /sendBeacon/]) {
        if (word.test(text)) found.push(`${relative(src, file)}: ${word}`)
      }
    }
    expect(found).toEqual([])
  })
})
