import { change } from '../../src/rules/draft'
import type { World } from '../../src/rules/types'
import { MON, sid } from './world'

/** A book with a piece, its place and a cut picture, a word for later and a suggested subject: every kind of record that Task 2 makes. */
export function withBook(world: World, id: () => string, subject = 'Algebra'): World {
  const on = sid(world, subject)
  return change(world, id, (d) => {
    const file = d.add({ t: 'file', kind: 'pdf', print: 'ab'.repeat(32), size: 1234, type: 'application/pdf', pages: 60, labels: ['i', 'ii'] }).id
    d.add({ t: 'filename', file, text: 'Test book' })
    d.add({ t: 'printed', file, page: 9 })
    const piece = d.add({ t: 'piece', file, name: 'Chapter 2: Negligence', first: 21, last: 32 }).id
    d.add({ t: 'piecesubject', piece, subject: on })
    d.add({ t: 'place', piece, page: 25, seq: d.settings.nextN })
    d.add({ t: 'readday', piece, day: MON })
    d.add({ t: 'later', text: 'Gravity', from: on })
    const idea = d.add({ t: 'subject' }).id
    d.add({ t: 'name', subject: idea, text: 'From an AI', main: true })
    d.add({ t: 'suggested', subject: idea })
    d.add({ t: 'picture', subject: on, file, caption: 'A drawing', page: 28, box: [0.1, 0.2, 0.5, 0.4] })
  })
}
