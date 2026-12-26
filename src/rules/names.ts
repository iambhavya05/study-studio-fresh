export const MAX_NAME = 80

/** Two names match if they differ only in capitals, extra spaces or the style of apostrophe. */
export function nameKey(name: string): string {
  return cleanName(name).replace(/[\u2018\u2019\u02bc\u0060\u00b4\u2032]/g, "'").toLowerCase()
}

export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim()
}

/** A subject's name from a person's words: a capital first, no punctuation at its ends. */
export function subjectNameFrom(words: string): string {
  const bare = cleanName(words).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
  return bare.charAt(0).toUpperCase() + bare.slice(1)
}

/** The person's words, one per button. */
export function wordsOf(text: string): string[] {
  return cleanName(text).split(' ').map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean)
}
