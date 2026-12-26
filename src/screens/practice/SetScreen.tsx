import { useApp } from '../../parts/context'
import { Button } from '../../parts/ui'
import { stockOf } from '../../rules/practice/stock'
import { Answering } from './Answering'
import { Result } from './Result'

/** One set, wherever it has got to. */
export function SetScreen({ id }: { id: string }) {
  const app = useApp()
  const set = stockOf(app.world).set(id)
  if (!set) {
    return (
      <section>
        <p>This set isn't here any more.</p>
        <Button main onClick={() => app.go({ screen: 'practice' })}>Back to Practice</Button>
      </section>
    )
  }
  return set.stage === 'open' ? <Answering set={set} /> : <Result set={set} />
}
