import { cleanName, MAX_NAME, nameKey } from '../names'

const WORDS = '(?:[Cc][Hh][Aa][Pp][Tt][Ee][Rr]|[Uu][Nn][Ii][Tt]|[Pp][Aa][Rr][Tt]|[Ss][Ee][Cc][Tt][Ii][Oo][Nn]|[Ll][Ee][Ss][Ss][Oo][Nn]|[Mm][Oo][Dd][Uu][Ll][Ee]|[Tt][Oo][Pp][Ii][Cc])'
/** What may come straight after a number: nothing more of the same word. So 498A, 42nd and 50-50 aren't numbering. */
const ENDS = '(?=$|\\s|[:)\\]]|\\.(?!\\d)|[-\u2013\u2014](?!\\d))'
/** A Roman number under 100, written properly. So CIVIL isn't one. */
const ROMAN = '(?=[IVXLC])(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})'
const NUMBERINGS = [
  // Chapter 3, UNIT IV, Section B
  new RegExp(`^${WORDS}\\s+(?:\\d+(?:\\.\\d+)*|${ROMAN}|[A-Za-z])${ENDS}`, 'u'),
  // 3 or 3.2, and (3): under 100
  /^[([]?\d{1,2}(?:\.\d+)*(?=$|\s|[:)\]]|\.(?!\d)|[-\u2013\u2014]\s)/u,
  // III. or (c)
  new RegExp(`^[(\\[]?(?:${ROMAN}|${ROMAN.replace(/[A-Z]+/g, (x) => x.toLowerCase())}|[A-Za-z])[.)\\]](?=\\s|$)`, 'u'),
]

/** A row's name without the numbering at its front, or the whole name where that isn't numbering. */
export function plainTitle(name: string): string {
  const whole = cleanName(name)
  for (const kind of NUMBERINGS) {
    const found = kind.exec(whole)
    if (!found) continue
    const rest = whole.slice(found[0].length)
    const title = rest.replace(/^[\s.:()[\]\-\u2013\u2014]+/u, '')
    // "Section 5 of the Limitation Act": the number belongs to the name.
    const runsOn = /[\p{L}\p{N}]$/u.test(found[0]) && /^ \p{Ll}/u.test(rest)
    return title === '' || runsOn ? whole : title
  }
  return whole
}

/** The same name, numbering aside. */
export const sameTitle = (a: string, b: string): boolean => nameKey(plainTitle(a)) === nameKey(plainTitle(b))

/** A name for a new subject. A long one is shortened to the last whole word that fits. */
export function subjectTitle(name: string): string {
  const title = plainTitle(name)
  if (title.length <= MAX_NAME) return title
  const cut = title.slice(0, MAX_NAME + 1)
  const space = cut.lastIndexOf(' ')
  return (space > 0 ? cut.slice(0, space) : title.slice(0, MAX_NAME)).replace(/[\s,;:.\-\u2013\u2014]+$/u, '')
}

/** What isn't a part of the subject itself, such as the cover and the index. Its row starts unticked. */
export const isExtra = (name: string): boolean =>
  /^(?:cover|contents|preface|foreword|acknowledge?ments|index|bibliography|glossary|(?:table|list) of\b.*)$/i.test(cleanName(name))
