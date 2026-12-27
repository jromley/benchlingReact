import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './App.css'
import Home from './pages/Home.jsx'
import CurrentEndeavors from './pages/CurrentEndeavors.jsx'
import AIIntegration from './pages/AIIntegration.jsx'
import PersonalProjects from './pages/PersonalProjects.jsx'
import NotFound from './pages/NotFound.jsx'
import GingerbreadPage from './components/GingerbreadPage.jsx'

const ROUTES = {
  '': Home,
  '/current-endeavors': CurrentEndeavors,
  '/ai-integration': AIIntegration,
  '/projects': PersonalProjects,
  '/projects/gingerbread': GingerbreadPage,
  '/gingerbread': GingerbreadPage, // older link, kept working
}

const Page = ROUTES[window.location.pathname.replace(/\/+$/, '')] ?? NotFound

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)
