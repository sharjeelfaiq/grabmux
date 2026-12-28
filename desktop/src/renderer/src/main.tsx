import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { CrashGate } from '@/features/problems/crash-page'
import { noteCrash } from '@shared/ui/problems/crash'
import './styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('The page has no root element')

// Outside what is drawn, so the page itself goes on.
window.addEventListener('error', ({ error }) => noteCrash(error))
window.addEventListener('unhandledrejection', ({ reason }) => noteCrash(reason))

createRoot(root).render(
  <StrictMode>
    <CrashGate>
      <App />
    </CrashGate>
  </StrictMode>,
)
