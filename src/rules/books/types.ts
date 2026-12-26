import type { Base, Day } from '../types'

// The shapes of books and pictures. The file itself is kept apart, under its fingerprint, and never goes in the backup.
// A file's name, a piece's subject and the place in it can each change by themselves, so each is a small record of its own.

export type FileKind = 'pdf' | 'picture'
/** A PDF or a picture the person already has. print is its fingerprint. pages and labels are there once it has been opened. */
export interface FileRec extends Base { t: 'file'; kind: FileKind; print: string; size: number; type: string; pages?: number; labels?: string[] }
export interface FileNameRec extends Base { t: 'filename'; file: string; text: string }
/** "Printed page 1 is page [9] of the file", as the person typed it. */
export interface PrintedRec extends Base { t: 'printed'; file: string; page: number }
/** A run of pages in a file. It only points at them. */
export interface PieceRec extends Base { t: 'piece'; file: string; name: string; first: number; last: number }
export interface PieceSubjectRec extends Base { t: 'piecesubject'; piece: string; subject: string }
/** The page of the file last on the screen, and its turn among everything opened. */
export interface PlaceRec extends Base { t: 'place'; piece: string; page: number; seq: number }
export interface ReadDayRec extends Base { t: 'readday'; piece: string; day: Day }
/** A picture under a subject's notes: a whole file, or a box cut from a page, as four fractions of it (left, top, width, height). */
export interface PictureRec extends Base { t: 'picture'; subject: string; file: string; caption: string; page?: number; box?: [number, number, number, number] }

export type BookRec = FileRec | FileNameRec | PrintedRec | PieceRec | PieceSubjectRec | PlaceRec | ReadDayRec | PictureRec
export const BOOK_TYPES: BookRec['t'][] = ['file', 'filename', 'printed', 'piece', 'piecesubject', 'place', 'readday', 'picture']

/** What's known of a file that's kept on this device. */
export interface FileInfo { print: string; name: string; kind: FileKind; type: string; size: number }
