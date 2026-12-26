import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// On GitHub Pages the app lives at https://OWNER.github.io/REPOSITORY/, so the base
// path comes from the repository's name. On a computer it is /.
const repository = process.env.GITHUB_REPOSITORY?.split('/')[1]
const base = repository ? `/${repository}/` : '/'

// The icons are made from this one SVG each time the app is built, so the project
// itself holds no picture files. public/icon.svg is written here and ignored by Git.
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#1f4e5f"/>
<path d="M136 150h160a40 40 0 0 1 40 40v182H176a40 40 0 0 1-40-40z" fill="#f6f1e7"/>
<path d="M336 190h40v182h-40z" fill="#d9cdb5"/>
<path d="M176 210h120M176 260h120M176 310h80" stroke="#1f4e5f" stroke-width="18" stroke-linecap="round"/>
</svg>
`
const publicDir = fileURLToPath(new URL('./public/', import.meta.url))
mkdirSync(publicDir, { recursive: true })
writeFileSync(`${publicDir}icon.svg`, icon)

// The worker of pdfjs-dist and its four folders of helper files go in the build as they are, under the library's own version.
const pdfjs = fileURLToPath(new URL('./node_modules/pdfjs-dist/', import.meta.url))
const { version } = JSON.parse(readFileSync(`${pdfjs}package.json`, 'utf8')) as { version: string }
for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) cpSync(`${pdfjs}${folder}`, `${publicDir}pdfjs/${version}/${folder}`, { recursive: true })
cpSync(`${pdfjs}legacy/build/pdf.worker.min.mjs`, `${publicDir}pdfjs/${version}/pdf.worker.min.mjs`)

if (process.env.VITEST) process.env.TZ = 'Asia/Kolkata'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      pwaAssets: { image: 'public/icon.svg', preset: 'minimal-2023', overrideManifestIcons: true },
      manifest: {
        name: 'Study Studio',
        short_name: 'Study Studio',
        description: "See how much of a syllabus you've taken in. Everything stays on this device.",
        display: 'standalone',
        theme_color: '#1f4e5f',
        background_color: '#1f4e5f',
      },
      workbox: {
        // Other apps on the same github.io address share its storage, so the kept files carry this app's own name.
        cacheId: 'study-studio-fresh',
        // The published app always has this kind of service worker. Said here so that the tests build the same kind.
        mode: 'production',
        // The web manifest isn't in this list: the plugin adds it by itself, and a second entry would stop the install.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,json,woff2}', 'pdfjs/**/*'],
        // Whatever its size: with no internet, a book needs all of them.
        maximumFileSizeToCacheInBytes: 50 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'happy-dom',
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 30000,
  },
})
