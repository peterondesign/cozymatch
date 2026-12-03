import { createRoot } from 'react-dom/client'
import { Grocer3D } from './Grocer3D'
import { Park } from './Park'
import { MatchaLoader } from './MatchaLoader'
import './styles.css'

const path = window.location.pathname.replace(/\/+$/, '').toLowerCase()
createRoot(document.getElementById('root')!).render(<MatchaLoader>{path === '/park' ? <Park /> : <Grocer3D />}</MatchaLoader>)
