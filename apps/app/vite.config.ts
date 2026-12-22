import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import tailwindcss from '@tailwindcss/vite'
import { ocrFiles } from './vite.ocr.ts'

// The version of the app is the one in package.json, so there is a single place to change it.
const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), ocrFiles()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // A test with several waits needs more than the five seconds of the default on a slow machine.
    testTimeout: 15000,
    // Vitest leaves style sheets empty. The one of the app is read as text by a test that guards
    // the rules the settings depend on.
    css: { include: [/src\/index\.css/] },
  },
})
