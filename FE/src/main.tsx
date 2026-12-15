import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// The token layer loads once, globally, and everything else is built against
// its semantic names (D-16).
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'
import './styles/screens.css'

import App from './App.tsx'
import { initTheme } from './lib/theme.ts'

// Apply any stored theme and density choice before first paint, so the page
// does not flash the wrong one.
initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
