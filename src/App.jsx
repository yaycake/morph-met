import { useState } from 'react'
import './App.css'
import Slideshow from './Slideshow'

function App() {
  const [showSlideshow, setShowSlideshow] = useState(false)

  const handleBegin = () => {
    setShowSlideshow(true)
  }

  if (showSlideshow) {
    return <Slideshow />
  }

  return (
    <div className="landing">
      <h1 className="title">Morph Through the MET</h1>
      <button className="begin-button" onClick={handleBegin}>begin</button>
    </div>
  )
}

export default App
