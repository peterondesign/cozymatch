import { createRoot } from 'react-dom/client'
import { Grocer3D } from './Grocer3D'
import { Park } from './Park'
import { Cafe } from './cafe/Cafe'
import { MatchaLoader } from './MatchaLoader'
import './styles.css'

const path = window.location.pathname.replace(/\/+$/, '').toLowerCase()
const scene = path === '/park' ? <Park /> : (path === '/cafe' || path === '/counter') ? <Cafe /> : <Grocer3D />
createRoot(document.getElementById('root')!).render(<MatchaLoader>{scene}</MatchaLoader>)
