import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import './styles/interaction.css'
import './styles/glass.css'
import { manageDialogs } from './components/modals/manageDialogs'

const cleanup = manageDialogs()
if (import.meta.hot) import.meta.hot.dispose(cleanup)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

