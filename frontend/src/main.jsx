import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { installBrowserExtensionErrorFilter } from './utils/browserExtensionErrors.js'
import App from './App.jsx'

installBrowserExtensionErrorFilter()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
