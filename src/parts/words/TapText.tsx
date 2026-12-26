import { useState, type MouseEvent } from 'react'
import { findRun, paragraphsOf, tokensOf, wordAt } from '../../rules/words'
import { Box } from '../ui'
import { WordPanel } from './WordPanel'

/** Is the tap on the word itself, or close to it? A tap beside a line isn't on its last word. */
function isOn(e: MouseEvent, node: Node, start: number, end: number): boolean {
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, end)
  const boxes = [...(range.getClientRects?.() ?? [])]
  return !boxes.length || boxes.some((b) => e.clientX >= b.left - 8 && e.clientX <= b.right + 8 && e.clientY >= b.top - 8 && e.clientY <= b.bottom + 8)
}

/** The place in the text under a tap. Browsers say it in one of two ways. */
function offsetAt(e: MouseEvent, p: Element): { node: Node; offset: number } | undefined {
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null }
  const at = doc.caretPositionFromPoint?.(e.clientX, e.clientY)
  const range = at ? undefined : doc.caretRangeFromPoint?.(e.clientX, e.clientY)
  const node = at?.offsetNode ?? range?.startContainer
  return node && p.contains(node) ? { node, offset: at?.offset ?? range?.startOffset ?? 0 } : undefined
}

export interface Text { key: string; text: string }
interface Open { key: string; at: number; from: number; to: number }

/**
 * Text in which any word can be opened as a subject. One handler looks after the whole text.
 * The panel opens just below the paragraph, so the reading place doesn't move.
 */
export function useWords(reading: string, texts: Text[]) {
  const [open, setOpen] = useState<Open | null>(null)
  const [typed, setTyped] = useState('')
  const [none, setNone] = useState(false)

  const show = ({ key, text }: Text) => {
    const tap = (e: MouseEvent<HTMLDivElement>) => {
      // Someone who is selecting words to copy isn't opening one.
      if (window.getSelection?.()?.type === 'Range') return
      const p = (e.target as Element).closest?.('[data-p]')
      const place = p ? offsetAt(e, p) : undefined
      if (!p || !place) return
      const at = Number(p.getAttribute('data-p'))
      const paragraph = paragraphsOf(text)[at] ?? ''
      const word = wordAt(paragraph, place.offset)
      if (word === undefined) return
      const { start, end } = tokensOf(paragraph)[word]
      if (isOn(e, place.node, start, end)) setOpen({ key, at, from: word, to: word })
    }
    return (
      <div className="taptext" onClick={tap}>
        {paragraphsOf(text).map((p, i) => (
          <div key={i}>
            <p className="text" data-p={i}>{p}</p>
            {open?.key === key && open.at === i ? (
              <WordPanel key={`${key} ${i}`} reading={reading} paragraph={p} from={open.from} to={open.to} onRun={(from, to) => setOpen({ ...open, from, to })} onClose={() => setOpen(null)} />
            ) : null}
          </div>
        ))}
      </div>
    )
  }

  const find = () => {
    for (const t of texts) {
      const hit = findRun(paragraphsOf(t.text), typed)
      if (!hit) continue
      setOpen({ key: t.key, ...hit })
      setTyped('')
      return setNone(false)
    }
    setNone(true)
  }
  /** For a keyboard or a screen reader. */
  const box = texts.some((t) => t.text.trim()) ? (
    <form className="goto openword" onSubmit={(e) => { e.preventDefault(); find() }}>
      <Box label="Open a word from this text" value={typed} onChange={(v) => { setTyped(v); setNone(false) }} />
      <button type="submit" className="small">Open it</button>
      {none ? <p role="alert">That isn't in this text.</p> : null}
    </form>
  ) : null
  return { show, box }
}
