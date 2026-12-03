import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Park } from './Park'
import './styles.css'

createRoot(document.getElementById('root')!).render(window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/park' ? <Park /> : <App />)
