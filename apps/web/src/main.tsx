import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ThemeProvider } from './lib/theme'
import './index.css'

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    try {
      const last = Number(window.sessionStorage.getItem('stepup:chunk-reload') || '0')
      if (Date.now() - last > 15_000) {
        window.sessionStorage.setItem('stepup:chunk-reload', String(Date.now()))
        window.location.reload()
      }
    } catch {
      window.location.reload()
    }
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </React.StrictMode>,
)
