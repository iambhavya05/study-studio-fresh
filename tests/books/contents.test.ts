import { describe, expect, it } from 'vitest'
import { depthOf, firstDepth, readContents, startsAt } from '../../src/rules/books/contents'
import { isExtra, plainTitle, subjectTitle } from '../../src/rules/books/names'
import { freshRows } from '../../src/rules/books/rows'
import { CONTENTS, pages, rowsAt, torts, withTestBook } from '../helpers/torts'

const chapters = ['Chapter 1: Nature of torts 9-20', 'Chapter 2: Negligence 21-32', 'Chapter 3: Nuisance 33-44', 'Chapter 4: Defamation 45-56', 'no Index 57-60']

describe('the numbering at the front of a name', () => {
  it('goes, whatever its style', () => {
    for (const name of ['Chapter 3: Nuisance', 'UNIT IV - Nuisance', '3.2 Nuisance', 'III. Nuisance', '(c) Nuisance', '3) Nuisance', '3 \u2013 Nuisance', 'Module b. Nuisance', '(iii) Nuisance', 'chapter 12 Nuisance']) {
      expect([name, plainTitle(name)]).toEqual([name, 'Nuisance'])
    }
  })
  it('stays where it is part of the name', () => {
    for (const name of ['Part performance', 'Civil wrongs', '1857 revolt', '42nd Amendment', 'Section 498A and cruelty', 'Section 5 of the Limitation Act', 'Chapter 3', 'UNIT CIVIL LAW', '50-50 partners', 'U.S. courts', '3-D models', '3,000 cases']) {
      expect(plainTitle(name)).toBe(name)
    }
  })
  it('a new name over 80 characters is shortened to the last whole word that fits', () => {
    const long = `Chapter 2: ${'liability '.repeat(12)}`.trim()
    expect(subjectTitle(long)).toBe('liability '.repeat(8).trim())
    expect(subjectTitle('x'.repeat(90)).length).toBe(80)
    expect(subjectTitle(`${'x'.repeat(75)} words`).length).toBe(75)
  })
  it('knows what is not a part of the subject', () => {
    for (const name of ['Cover', 'INDEX', 'Table of cases', 'List of statutes', 'Acknowledgements', 'Preface']) expect(isExtra(name)).toBe(true)
    for (const name of ['Index numbers', 'Tables', 'Negligence', 'Contents of a will']) expect(isExtra(name)).toBe(false)
  })
})

describe("the PDF's own contents list", () => {
  it('gives the pieces of the test book, smaller ones, and bigger ones again', () => {
    const { world, file } = withTestBook(torts().world)
    expect(pages(rowsAt(world, file))).toEqual(chapters)
    expect(pages(rowsAt(world, file, 2))).toEqual([
      'Introduction 9-14', 'Main points 15-20', '2.1 Duty of care 21-26', '2.2 Breach of duty 27-32', 'Introduction 33-38', 'Main points 39-44', 'Introduction 45-50', 'Main points 51-56', 'no Index 57-60',
    ])
    expect(pages(rowsAt(world, file, 1))).toEqual(chapters)
  })

  it('starts at the first level with more than one entry, and the first inside another starts where that one starts', () => {
    const book = [{ title: 'The book', page: 1, inside: [{ title: 'One', page: 3, inside: [{ title: 'Deep', page: 4, inside: [] }, { title: 'Deeper', page: 6, inside: [] }] }, { title: 'Two', page: 9, inside: [] }] }]
    expect(firstDepth(book)).toBe(2)
    expect(startsAt(book, 2).starts).toEqual([{ name: 'One', page: 1, inside: [] }, { name: 'Two', page: 9, inside: [] }])
    expect(startsAt(book, 3).starts).toEqual([{ name: 'Deep', page: 1, inside: ['One'] }, { name: 'Deeper', page: 6, inside: ['One'] }, { name: 'Two', page: 9, inside: [] }])
  })

  it('puts them in page order, and leaves out an entry that leads to no page', () => {
    const { starts, leftOut } = startsAt([{ title: 'B', page: 9, inside: [] }, { title: 'Lost', inside: [] }, { title: 'A', page: 2, inside: [] }], 1)
    expect([starts.map((s) => s.name), leftOut]).toEqual([['A', 'B'], 1])
  })

  it('finds again how small the saved pieces were', () => {
    expect(depthOf(CONTENTS, [9, 21, 33, 45])).toBe(1)
    expect(depthOf(CONTENTS, [9, 15, 21, 27, 33, 39, 45, 51])).toBe(2)
    expect(depthOf(CONTENTS, [9, 21, 34, 45])).toBe(1)
    expect(depthOf(CONTENTS, [1])).toBe(0)
  })
})

describe('contents that are typed', () => {
  const text = 'Nature of torts 1\nNegligence 13\nNuisance 25\nDefamation 37\nRemedies'
  it('give the same first pages, and name the line that has none', () => {
    const { world, file } = withTestBook(torts().world)
    const read = readContents(text, 9, 60)
    expect(pages(freshRows(world, file, read.starts, 60))).toEqual(['Nature of torts 9-20', 'Negligence 21-32', 'Nuisance 33-44', 'Defamation 45-60'])
    expect(read.problems).toEqual([{ line: 5, text: "This line doesn't end in a page number, so it was left out." }])
  })
  it('drop a row of dots, and keep a name that ends in a number', () => {
    for (const line of ['Negligence ..... 13', 'Negligence . . . . 13', 'Negligence\u2026\u2026 13', 'Negligence\t13', 'Negligence.....13']) expect(readContents(line, 9, 60).starts).toEqual([{ name: 'Negligence', page: 21, inside: [] }])
    expect(readContents('Chapter 2 13\nTorts etc. 14', 1, 60).starts.map((s) => s.name)).toEqual(['Chapter 2', 'Torts etc.'])
  })
  it('say which line goes back, which is not in the file and which has no name', () => {
    const read = readContents('One 5\n\nTwo 4\nThree 5\nFour 99\n12', 1, 60)
    expect(read.starts.map((s) => s.name)).toEqual(['One', 'Three'])
    expect(read.problems.map((p) => p.line)).toEqual([3, 5, 6])
  })
})
