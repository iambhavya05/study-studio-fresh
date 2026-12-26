// The service worker that vite-plugin-pwa makes keeps the app's own files for use with no
// internet. When a new version is ready, Today shows "Update". It never reloads by itself.

let waiting: ServiceWorker | null = null

export function watchForUpdates(onReady: () => void): void {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  const base = import.meta.env.BASE_URL
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).then((reg) => {
    const found = (w: ServiceWorker | null) => {
      if (w && navigator.serviceWorker.controller) {
        waiting = w
        onReady()
      }
    }
    if (reg.waiting) found(reg.waiting)
    reg.addEventListener('updatefound', () => {
      const w = reg.installing
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed') found(w)
      })
    })
  }).catch(() => undefined)
}

/** Only when the person taps "Update". */
export function applyUpdate(): void {
  if (!waiting) return
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
  waiting.postMessage({ type: 'SKIP_WAITING' })
}
