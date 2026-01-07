import { useState, useEffect } from 'react'
import './Slideshow.css'

function Slideshow() {
  const [currentImage, setCurrentImage] = useState(null)
  const [nextImage, setNextImage] = useState(null)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [paintingIds, setPaintingIds] = useState([])
  const [usedIds, setUsedIds] = useState(new Set())
  const [isPaused, setIsPaused] = useState(false)
  const [imageDisplayTime, setImageDisplayTime] = useState(null)

  const DISPLAY_DURATION = 5000 // Fixed time each image is displayed (5 seconds)

  // Fetch initial list of painting IDs
  useEffect(() => {
    const fetchPaintingIds = async () => {
      try {
        const response = await fetch(
          'https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&medium=Paintings&q=painting'
        )
        const data = await response.json()
        if (data.objectIDs && data.objectIDs.length > 0) {
          setPaintingIds(data.objectIDs)
        }
      } catch (error) {
        console.error('Error fetching painting IDs:', error)
      }
    }

    fetchPaintingIds()
  }, [])

  // Fetch a random painting
  const fetchRandomPainting = async () => {
    if (paintingIds.length === 0) return null

    // Reset used IDs if we've used them all
    if (usedIds.size >= paintingIds.length) {
      setUsedIds(new Set())
    }

    let attempts = 0
    const maxAttempts = 20

    while (attempts < maxAttempts) {
      const randomIndex = Math.floor(Math.random() * paintingIds.length)
      const objectId = paintingIds[randomIndex]

      if (usedIds.has(objectId)) {
        attempts++
        continue
      }

      try {
        const response = await fetch(
          `https://collectionapi.metmuseum.org/public/collection/v1/objects/${objectId}`
        )
        const data = await response.json()

        if (data.primaryImage && data.objectName !== 'Sculpture') {
          setUsedIds(prev => new Set([...prev, objectId]))
          return {
            id: objectId,
            url: data.primaryImage,
            title: data.title,
            artist: data.artistDisplayName || 'Unknown Artist',
            date: data.objectDate || ''
          }
        }
      } catch (error) {
        console.error('Error fetching painting:', error)
      }

      attempts++
    }

    return null
  }

  // Preload an image and return a promise when it's loaded
  const preloadImage = (url) => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(url)
      img.onerror = reject
      img.src = url
    })
  }

  // Load initial image
  useEffect(() => {
    if (paintingIds.length > 0 && !currentImage) {
      const loadInitialImage = async () => {
        const painting = await fetchRandomPainting()
        if (painting) {
          // Wait for image to load before setting it
          try {
            await preloadImage(painting.url)
            setCurrentImage(painting)
            setImageDisplayTime(Date.now())
          } catch (error) {
            console.error('Error loading initial image:', error)
            // Try another painting if this one fails
            loadInitialImage()
          }
        }
      }
      loadInitialImage()
    }
  }, [paintingIds])

  // Auto-advance slideshow
  useEffect(() => {
    if (!currentImage || isPaused || !imageDisplayTime) return

    let nextPaintingReady = null
    let cancelled = false

    // Start preloading the next image early
    const preloadNext = async () => {
      const painting = await fetchRandomPainting()
      if (painting && !cancelled) {
        try {
          await preloadImage(painting.url)
          nextPaintingReady = painting
        } catch (error) {
          console.error('Error preloading image:', error)
        }
      }
    }

    // Start preloading 2 seconds before transition
    const preloadTimeout = setTimeout(preloadNext, DISPLAY_DURATION - 2000)

    // Transition at exactly DISPLAY_DURATION
    const transitionTimeout = setTimeout(() => {
      if (cancelled) return

      const doTransition = () => {
        if (nextPaintingReady) {
          setNextImage(nextPaintingReady)
          setIsTransitioning(true)

          setTimeout(() => {
            if (!cancelled) {
              setCurrentImage(nextPaintingReady)
              setNextImage(null)
              setIsTransitioning(false)
              setImageDisplayTime(Date.now())
            }
          }, 1000)
        } else {
          // If image isn't ready yet, wait a bit and try again
          setTimeout(() => {
            if (!cancelled) doTransition()
          }, 100)
        }
      }

      doTransition()
    }, DISPLAY_DURATION)

    return () => {
      cancelled = true
      clearTimeout(preloadTimeout)
      clearTimeout(transitionTimeout)
    }
  }, [currentImage, paintingIds, usedIds, isPaused, imageDisplayTime])

  if (!currentImage) {
    return (
      <div className="slideshow">
        <div className="loading">Loading paintings...</div>
      </div>
    )
  }

  const togglePause = () => {
    setIsPaused(!isPaused)
  }

  return (
    <div className="slideshow">
      <button className="pause-button" onClick={togglePause}>
        {isPaused ? '▶' : '⏸'}
      </button>
      <div className={`image-container ${isTransitioning ? 'transitioning' : ''}`}>
        <img
          key={`current-${currentImage.id}`}
          src={currentImage.url}
          alt={currentImage.title}
          className="painting-image current"
        />
        {nextImage && (
          <img
            key={`next-${nextImage.id}`}
            src={nextImage.url}
            alt={nextImage.title}
            className="painting-image next"
          />
        )}
      </div>
      <div className="painting-info">
        <p>
          {currentImage.title} | {currentImage.artist}
          {currentImage.date && ` | ${currentImage.date}`}
        </p>
      </div>
    </div>
  )
}

export default Slideshow
