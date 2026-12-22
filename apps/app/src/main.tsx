import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { resolveSettings } from './features/settings/settings'
import { getDefaultStore } from './features/settings/settingsContext'
import { resolveLanguage } from './i18n/languages'
import { loadLabels } from './i18n/load'

function start() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

// The texts of the language are read before the first screen, so it does not show up in another
// language for a moment. If they cannot be read the app starts anyway.
const { language } = resolveSettings(getDefaultStore().getSnapshot())
void loadLabels(resolveLanguage(language, navigator.languages)).then(start, start)
