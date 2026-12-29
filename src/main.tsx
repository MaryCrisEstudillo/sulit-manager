import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { db } from './db.ts'

const root = document.getElementById('root')!

db.open().then(
  () =>
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  () => {
    root.className = 'empty'
    root.textContent = "This browser isn't letting the app save data. Open it in Safari or Chrome, not in a private window."
  },
)
