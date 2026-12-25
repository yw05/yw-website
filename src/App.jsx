import { useState } from 'react'
import WelcomeIntro from './components/WelcomeIntro'
import './App.css'
import PortfolioPage from './components/PortfolioPage'
import GlowingCursor from './components/GlowingCursor'

function App() {
  // The particle sculpture assembles only once the welcome intro has cleared.
  const [introDone, setIntroDone] = useState(false)
  return <><WelcomeIntro onFinish={() => setIntroDone(true)} /><GlowingCursor /><PortfolioPage ready={introDone} /></>
}

export default App
