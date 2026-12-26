import { useApp } from '../context'
import { addFile } from '../../rules/books/files'
import { booksOf } from '../../rules/books'
import type { FileKind } from '../../rules/books/types'
import { fingerprint, kindOfFile, plainName } from '../../storage/files'

/** new: it's in the list now. here: it was already. back: it was missing from this device, and everything it holds works again. */
export type Added = { file: string; how: 'new' | 'here' | 'back' } | { why: string }

export const NO_ROOM = "There isn't room for this file on this device."
const WRONG: Record<FileKind, string> = {
  pdf: "This isn't a PDF, so it wasn't added.", picture: "This isn't a JPEG, PNG or WebP picture, so it wasn't added.",
}

/** Keeps a file on this device, once, and puts it in the list. */
export function useAddFile(): (chosen: File, want: FileKind) => Promise<Added> {
  const app = useApp()
  return async (chosen, want) => {
    const is = kindOfFile(chosen)
    if (is?.kind !== want) return { why: WRONG[want] }
    let info
    try {
      info = { print: await fingerprint(chosen), name: plainName(chosen.name), ...is, size: chosen.size }
    } catch {
      return { why: "This file couldn't be read, so it wasn't added." }
    }
    const known = booksOf(app.store.world).byPrint(info.print)
    if (known && app.store.kept.has(info.print)) return { file: known.id, how: 'here' }
    try {
      await app.store.keep({ ...info, blob: chosen.slice(0, chosen.size, info.type) })
    } catch {
      return { why: NO_ROOM }
    }
    if (known) return { file: known.id, how: 'back' }
    let file = ''
    app.update((w, id) => {
      const r = addFile(w, id, info)
      file = r.file
      return r.world
    })
    return { file, how: 'new' }
  }
}
