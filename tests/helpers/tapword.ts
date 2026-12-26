import { act } from 'react'
import { settle, type Screen } from './screen'

/** Taps a word in a text, the way a finger does: the browser says which letter is under it. */
export async function tapWord(s: Screen, word: string, nth = 0): Promise<void> {
  const p = [...s.el.querySelectorAll('[data-p]')].filter((x) => x.textContent?.includes(word))[nth]
  if (!p) throw new Error(`No text with "${word}"`)
  const node = [...p.childNodes].find((n) => n.nodeType === 3) as Node
  const doc = document as unknown as { caretPositionFromPoint?: unknown }
  const before = doc.caretPositionFromPoint
  doc.caretPositionFromPoint = () => ({ offsetNode: node, offset: (node.textContent ?? '').indexOf(word) + 1 })
  await act(async () => { p.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
  doc.caretPositionFromPoint = before
  await settle()
}
