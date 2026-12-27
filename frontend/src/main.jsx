import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import GingerbreadPage from './components/GingerbreadPage.jsx'

const isGingerbread = window.location.pathname.replace(/\/+$/, '') === '/gingerbread'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isGingerbread ? <GingerbreadPage /> : <App />}
  </StrictMode>,
)
