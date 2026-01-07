import { useState, useEffect, useCallback, useRef } from 'react'
import './Slideshow.css'
import CurtainsImage from './CurtainsImage'

function Slideshow() {
  const [currentImage, setCurrentImage] = useState(null)
  const [nextImage, setNextImage] = useState(null)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [paintingIds, setPaintingIds] = useState([])
  const [usedIds, setUsedIds] = useState(new Set())
  const [isPaused, setIsPaused] = useState(false)
  const [imageDisplayTime, setImageDisplayTime] = useState(null)
  const [imageQueue, setImageQueue] = useState([])
  const isLoadingBatchRef = useRef(false)

  const DISPLAY_DURATION = 9000 // Time before transition starts (9 seconds)
  const BATCH_SIZE = 10 // Number of images to preload at once
  const PRELOAD_THRESHOLD = 5 // When queue drops to this size, load next batch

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
    const maxAttempts = 30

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

        if (!response.ok) {
          attempts++
          continue
        }

        const data = await response.json()

        // Validate the data more thoroughly
        if (
          data &&
          typeof data === 'object' &&
          data.primaryImage &&
          typeof data.primaryImage === 'string' &&
          data.primaryImage.startsWith('http') &&
          data.objectName !== 'Sculpture' &&
          data.title
        ) {
          setUsedIds(prev => new Set([...prev, objectId]))
          return {
            id: objectId,
            url: data.primaryImage,
            title: data.title || 'Untitled',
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

  // Load a batch of paintings
  const loadBatch = useCallback(async (count = BATCH_SIZE) => {
    if (isLoadingBatchRef.current || paintingIds.length === 0) return

    console.log(`Loading batch of ${count} paintings...`)
    isLoadingBatchRef.current = true
    const newPaintings = []

    for (let i = 0; i < count; i++) {
      const painting = await fetchRandomPainting()
      if (painting) {
        try {
          await preloadImage(painting.url)
          newPaintings.push(painting)
          console.log(`Preloaded ${i + 1}/${count}: ${painting.title}`)
        } catch (error) {
          console.error('Error preloading painting:', error)
        }
      }
    }

    console.log(`Batch complete: ${newPaintings.length} paintings loaded`)
    setImageQueue(prevQueue => [...prevQueue, ...newPaintings])
    isLoadingBatchRef.current = false
  }, [paintingIds, usedIds])

  // Load initial batch of images
  useEffect(() => {
    if (paintingIds.length > 0 && imageQueue.length === 0 && !currentImage) {
      loadBatch()
    }
  }, [paintingIds, imageQueue.length, currentImage, loadBatch])

  // Set initial image when first batch is ready
  useEffect(() => {
    if (!currentImage && imageQueue.length > 0) {
      const firstImage = imageQueue[0]
      setCurrentImage(firstImage)
      setImageQueue(prevQueue => prevQueue.slice(1))
      setImageDisplayTime(Date.now())
    }
  }, [imageQueue, currentImage])

  // Trigger loading next batch when queue is low
  useEffect(() => {
    if (imageQueue.length <= PRELOAD_THRESHOLD && !isLoadingBatchRef.current && paintingIds.length > 0) {
      loadBatch()
    }
  }, [imageQueue.length, paintingIds, loadBatch])

  // Auto-advance slideshow
  useEffect(() => {
    if (!currentImage || isPaused || !imageDisplayTime) return

    let cancelled = false

    // Transition at exactly DISPLAY_DURATION
    const transitionTimeout = setTimeout(() => {
      if (cancelled || imageQueue.length === 0) return

      const nextPainting = imageQueue[0]

      setNextImage(nextPainting)
      setIsTransitioning(true)

      setTimeout(() => {
        if (!cancelled) {
          setCurrentImage(nextPainting)
          setImageQueue(prevQueue => prevQueue.slice(1))
          setNextImage(null)
          setIsTransitioning(false)
          setImageDisplayTime(Date.now())
        }
      }, 1000)
    }, DISPLAY_DURATION)

    return () => {
      cancelled = true
      clearTimeout(transitionTimeout)
    }
  }, [currentImage, isPaused, imageDisplayTime, imageQueue])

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
        <CurtainsImage
          key={currentImage.id}
          src={currentImage.url}
          alt={currentImage.title}
          className="painting-image current"
        />
        {nextImage && (
          <CurtainsImage
            key={nextImage.id}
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
