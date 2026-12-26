import type { FileInfo } from '../../rules/books/types'
import { type Book, NeedsPassword, type OpenBook } from './book'

/** This file isn't kept on this device. */
export class NotHere extends Error {}

/** A file that's going to take the place of another one. */
export interface Swap { file: string; info: FileInfo; blob: Blob; book: Book; labels?: string[] }

interface Open { book: Promise<Book>; users: number }

/**
 * The PDFs that are open now. One that nothing on the screen needs is closed, except the last one, which is likely to be needed again.
 * A password is kept only here, until the app is closed.
 */
export class Shelf {
  private readonly open = new Map<string, Open>()
  private readonly passwords = new Map<string, string>()
  /** A better scan or a new edition that waits for its split to be saved. The old file stays until then. */
  waiting?: Swap
  constructor(private readonly file: (print: string) => Promise<Blob | undefined>, private readonly openBook: OpenBook) {}

  /** Opens a file, or finds it open. Each use ends with letGo. */
  use(print: string): Promise<Book> {
    const have = this.open.get(print)
    if (have) {
      have.users++
      return have.book
    }
    const o: Open = { book: this.read(print), users: 1 }
    this.open.set(print, o)
    o.book.catch(() => { if (this.open.get(print) === o) this.open.delete(print) })
    return o.book
  }

  letGo(print: string): void {
    const o = this.open.get(print)
    if (!o) return
    o.users = Math.max(0, o.users - 1)
    this.open.delete(print)
    this.open.set(print, o)
    const idle = [...this.open].filter(([, x]) => x.users === 0)
    for (const [key, x] of idle.slice(0, -1)) {
      this.open.delete(key)
      x.book.then((b) => b.close(), () => undefined)
    }
  }

  /** Remembers a password until the app is closed. */
  unlock(print: string, password: string): void {
    this.passwords.set(print, password)
  }

  /** Forgets a file that was going to take another one's place. */
  forget(): void {
    this.waiting?.book.close()
    this.waiting = undefined
  }

  /** Opens a file that isn't kept yet, such as a better scan. The one who asks closes it. */
  look(file: Blob, password?: string): Promise<Book> {
    return this.openBook(file, password)
  }

  private async read(print: string): Promise<Book> {
    const file = await this.file(print)
    if (!file) throw new NotHere()
    try {
      return await this.openBook(file, this.passwords.get(print))
    } catch (e) {
      if (e instanceof NeedsPassword) this.passwords.delete(print)
      throw e
    }
  }
}
