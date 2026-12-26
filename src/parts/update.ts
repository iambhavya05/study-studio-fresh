// The service worker that vite-plugin-pwa makes keeps the app's own files for use with no
// internet. When a new version is ready, Today shows "Update". It never reloads by itself.

let waiting: ServiceWorker | null = null

/** The browser's service workers, in a finished build. */
const workers = (): ServiceWorkerContainer | undefined =>
  import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker : undefined

export function watchForUpdates(onReady: () => void, sw = workers()): void {
  if (!sw) return
  const base = import.meta.env.BASE_URL
  sw.register(`${base}sw.js`, { scope: base }).then((reg) => {
    const found = (w: ServiceWorker | null) => {
      if (w && sw.controller) {
        waiting = w
        onReady()
      }
    }
    const watch = (w: ServiceWorker | null) => w?.addEventListener('statechange', () => {
      if (w.state === 'installed') found(w)
    })
    found(reg.waiting)
    // One may be on its way before the page is ready to hear of it.
    watch(reg.installing)
    reg.addEventListener('updatefound', () => watch(reg.installing))
  }).catch(() => undefined)
}

/** Only when the person taps "Update". */
export function applyUpdate(sw = workers(), reload = () => window.location.reload()): void {
  if (!waiting || !sw) return
  sw.addEventListener('controllerchange', () => reload(), { once: true })
  waiting.postMessage({ type: 'SKIP_WAITING' })
}
