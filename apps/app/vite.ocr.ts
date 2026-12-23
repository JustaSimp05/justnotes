import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

// The files that read text out of a photo. They are part of the app, under "ocr/", so it works
// without internet. The engine is the one with SIMD, which the WebViews of today all have.
const FILES: Record<string, string> = {
  'worker.min.js': 'tesseract.js/dist/worker.min.js',
  'core.wasm.js': 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'spa.traineddata': '@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz',
  'eng.traineddata': '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
}

// The language data is unpacked here: the Android build changes the files that end in ".gz".
function read(path: string): Buffer {
  const bytes = readFileSync(new URL(`./node_modules/${path}`, import.meta.url))
  return path.endsWith('.gz') ? gunzipSync(bytes) : bytes
}

export function ocrFiles(): Plugin {
  return {
    name: 'ocr-files',
    configureServer(server) {
      server.middlewares.use('/ocr', (request, response, next) => {
        const name = (request.url ?? '').split('?')[0].slice(1)
        if (!Object.hasOwn(FILES, name)) return next()
        const script = name.endsWith('.js')
        response.setHeader('Content-Type', script ? 'text/javascript' : 'application/octet-stream')
        response.end(read(FILES[name]))
      })
    },
    generateBundle() {
      for (const [name, path] of Object.entries(FILES)) {
        this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: read(path) })
      }
    },
  }
}
