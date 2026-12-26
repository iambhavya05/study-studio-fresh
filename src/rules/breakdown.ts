import { showDay } from './days'
import { distancesFrom, follows } from './graph'
import { indexOf } from './index'
import { examLine, kindOf, packOf } from './objectives'
import { questionObjective } from './serve'
import type { Ctx, ObjectiveRec, World } from './types'

// The question that asks any AI to break a subject down. It holds the objective and names of subjects, never notes, answers or marks.

/** The way down from an objective to a subject, by the shortest way. A side trip starts from the subject it left. */
export function wayDown(world: World, subject: string, o: ObjectiveRec | undefined): string[] {
  const ix = indexOf(world)
  const follow = follows(o)
  const dist = o ? distancesFrom(ix, o.id, follow) : new Map<string, number>()
  const up = (id: string): string[] => {
    const d = dist.get(id)
    if (d === undefined) return [ix.name(id)]
    const above = ix.from(id).filter((c) => (c.type === 'part' || c.type === 'before') && follow(c) && dist.get(c.to) === d - 1).sort((a, b) => a.n - b.n)[0]
    return above && above.to !== o?.id ? [...up(above.to), ix.name(id)] : [ix.name(id)]
  }
  if (dist.has(subject)) return up(subject)
  const near = [...ix.from(subject).map((c) => c.to), ...ix.to(subject).map((c) => c.from)].find((s) => s !== subject && dist.has(s) && ix.isSubject(s))
  return near ? [...up(near), ix.name(subject)] : [ix.name(subject)]
}

/** target: the subject being broken down, or the objective itself. form: the text with its gaps. */
export function breakdownText(form: string, world: World, ctx: Ctx, target: string): string {
  const ix = indexOf(world)
  const own = ix.objective(target)
  const o = own ?? questionObjective(world, ctx, target)
  const kind = kindOf(ctx.kinds, o?.kind)
  const pack = packOf(ctx.packs, o)
  const name = own ? own.words : ix.name(target)
  const parts = [...new Set(ix.everyTo(target).filter((c) => c.type === 'part').map((c) => ix.name(c.from)))]
  const gaps: Record<string, string> = {
    '{objective}': o?.words ?? name,
    '{kind}': kind.name,
    '{day, or "no date"}': o?.day ? showDay(o.day, true) : 'no date',
    '{done}': o && pack ? examLine(pack, o.day) : o?.line || kind.done,
    '{the way down from the objective, such as Accounts > Cash book}': own ? 'at the start' : wayDown(world, target, o).join(' > '),
    '{the names of its parts, or "nothing yet"}': parts.join(', ') || 'nothing yet',
    '{subject}': name,
  }
  const lines = form.split('\n').filter((line) => kind.uses === 'TRY' || !line.startsWith('TRY:'))
  // One pass, so that a name with braces in it is never taken for a gap.
  return lines.join('\n').replace(/\{[^}]*\}/g, (gap) => gaps[gap] ?? gap)
}
