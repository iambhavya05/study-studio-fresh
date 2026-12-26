import type { Rec, Settings, World } from './types'

type Fresh<R> = R extends Rec ? Omit<R, 'id' | 'n'> : never

/** Builds the next world. New records get an id from the given maker and the next order number. */
export class Draft {
  records: Record<string, Rec>
  settings: Settings
  joined?: Record<string, string>
  private snap: World | null = null
  constructor(world: World, private readonly newId: () => string) {
    this.records = { ...world.records }
    this.settings = { ...world.settings }
  }
  add<R extends Rec = Rec>(rec: Fresh<R>): R {
    const n = this.settings.nextN
    this.settings.nextN = n + 1
    const made = { ...rec, id: this.newId(), n } as R
    this.records[made.id] = made
    this.snap = null
    return made
  }
  set<R extends Rec>(rec: R): R {
    this.records[rec.id] = rec
    this.snap = null
    return rec
  }
  /** into: the subject that this one was joined to. */
  remove(id: string, into?: string) {
    delete this.records[id]
    if (into) this.joined = { ...this.joined, [id]: into }
    this.snap = null
  }
  /** A snapshot of the world so far. Each change makes a new one, so lookups never go stale. */
  world(): World {
    if (!this.snap) this.snap = { records: { ...this.records }, settings: { ...this.settings } }
    return this.snap
  }
}

export function change(world: World, newId: () => string, fn: (d: Draft) => void): World {
  const d = new Draft(world, newId)
  fn(d)
  const joined = d.joined ?? world.joined
  return { records: { ...d.records }, settings: { ...d.settings }, ...(joined ? { joined } : {}) }
}
