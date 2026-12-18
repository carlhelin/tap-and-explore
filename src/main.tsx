import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import timberBackground from './media/images/rust-and-timber.webp'
import './index.css'
import './styles/carousel.css'
import './styles/detail-card.css'
import './styles/collection.css'
import App from './App.tsx'

document.documentElement.style.setProperty(
  '--timber-bg',
  `url("${timberBackground}")`,
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
