import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startKeepAlive } from './api/keepAlive';
startKeepAlive();
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
