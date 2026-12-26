import { indexOf } from '../../rules/index'
import { setFact } from '../../rules/practice/act'
import { NO_SUBJECT } from '../../rules/practice/result'
import { labelOf, stockOf } from '../../rules/practice/stock'
import type { ItemRec } from '../../rules/practice/types'
import { useApp } from '../context'
import { Select } from '../Select'
import { Button } from '../ui'

/** Where a question comes from, and whether it has been checked. With tools: a way to check it. */
export function QuestionInfo({ item, tools = false }: { item: ItemRec; tools?: boolean }) {
  const app = useApp()
  const stock = stockOf(app.world)
  return (
    <div className="qinfo">
      <p className="source">{`Source: ${item.source}. `}<span className="label">{labelOf(stock, item)}</span></p>
      {tools && !item.sample && !stock.isChecked(item) ? (
        <Button small onClick={() => app.update((w, id) => setFact(w, id, item.id, 'checked', app.ctx.today))}>I've checked this against its source</Button>
      ) : null}
      {tools && !stock.subjectOf(item) ? <ChooseSubject item={item} /> : null}
    </div>
  )
}

/** Every subject on the map, by name. */
export function subjectOptions(world: Parameters<typeof indexOf>[0], first: string): { value: string; label: string }[] {
  const ix = indexOf(world)
  const all = ix.all('subject').filter((s) => !ix.isSuggested(s.id)).map((s) => ({ value: s.id, label: ix.name(s.id) })).sort((a, b) => a.label.localeCompare(b.label))
  return [{ value: '', label: first }, ...all]
}

/** "No subject yet", with a way to choose one. */
export function ChooseSubject({ item }: { item: ItemRec }) {
  const app = useApp()
  return (
    <Select label="Its subject" value="" hint={item.subjectName ? `"${item.subjectName}" isn't on your map.` : undefined} options={subjectOptions(app.world, NO_SUBJECT)}
      onChange={(subject) => app.update((w, id) => setFact(w, id, item.id, 'subject', subject || undefined))} />
  )
}
