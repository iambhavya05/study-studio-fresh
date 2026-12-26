import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { KINDS } from './data/kinds'
import { PACKS } from './data/packs'
import { applyUpdate, watchForUpdates } from './parts/update'
import './styles.css'

function Root() {
  const [ready, setReady] = useState(false)
  useEffect(() => watchForUpdates(() => setReady(true)), [])
  return <App packs={PACKS} kinds={KINDS} updateReady={ready} onUpdate={applyUpdate} />
}

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  )
}
