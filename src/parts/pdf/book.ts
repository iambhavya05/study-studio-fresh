// What the app asks of an open PDF. The only file that knows pdfjs-dist is open.ts.

/** One entry of a PDF's own contents list. page is a page of the file, if the entry leads to one. */
export interface Entry { title: string; page?: number; inside: Entry[] }

/** A part of a page: left, top, width and height, each as a fraction of the page. */
export type Box = [number, number, number, number]

export interface Book {
  pages: number
  /** The PDF's own page numbers, one for each page, if it has any. */
  labels(): Promise<string[] | undefined>
  contents(): Promise<Entry[]>
  /** The words of a page, with its own line breaks. */
  words(page: number): Promise<string>
  /** Height for each unit of width. */
  shape(page: number): Promise<number>
  /** Draws a page, or a part of one, as wide as asked. stop ends the drawing before it's done. */
  draw(page: number, canvas: HTMLCanvasElement, width: number, part?: Box): { done: Promise<void>; stop(): void }
  /** A smaller PDF of just these pages. */
  take(first: number, last: number): Promise<Uint8Array>
  close(): void
}

/** Opens a PDF that's kept on the device. */
export type OpenBook = (file: Blob, password?: string) => Promise<Book>

/** The PDF needs a password. wrong: the one given isn't right. */
export class NeedsPassword extends Error {
  constructor(readonly wrong: boolean) { super('This PDF needs a password.') }
}
