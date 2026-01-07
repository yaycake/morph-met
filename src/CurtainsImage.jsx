import { useEffect, useRef } from 'react'
import { Curtains, Plane } from 'curtainsjs'
import './CurtainsImage.css'

function CurtainsImage({ src, alt, className }) {
  const containerRef = useRef(null)
  const planeElementRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || !planeElementRef.current || !src) return

    // Initialize Curtains
    const curtains = new Curtains({
      container: containerRef.current,
      pixelRatio: Math.min(1.5, window.devicePixelRatio),
      watchScroll: false,
      production: true
    })

    // Vertex shader
    const vertexShader = `
      precision mediump float;

      attribute vec3 aVertexPosition;
      attribute vec2 aTextureCoord;

      uniform mat4 uMVMatrix;
      uniform mat4 uPMatrix;
      uniform mat4 uTextureMatrix0;

      varying vec2 vTextureCoord;

      void main() {
        gl_Position = uPMatrix * uMVMatrix * vec4(aVertexPosition, 1.0);
        vTextureCoord = (uTextureMatrix0 * vec4(aTextureCoord, 0.0, 1.0)).xy;
      }
    `

    // Fragment shader - simple fade in
    const fragmentShader = `
      precision mediump float;

      varying vec2 vTextureCoord;

      uniform sampler2D uSampler0;
      uniform float uTime;

      void main() {
        vec2 uv = vTextureCoord;
        vec4 color = texture2D(uSampler0, uv);

        // Fade in over 1 second
        float fadeIn = min(uTime, 1.0);

        gl_FragColor = vec4(color.rgb, color.a * fadeIn);
      }
    `

    const params = {
      vertexShader,
      fragmentShader,
      uniforms: {
        time: {
          name: 'uTime',
          type: '1f',
          value: 0
        }
      }
    }

    // Create plane
    const plane = new Plane(curtains, planeElementRef.current, params)

    plane.onReady(() => {
      console.log('Curtains plane ready for:', alt)
      const startTime = Date.now()

      plane.onRender(() => {
        const elapsed = (Date.now() - startTime) / 1000
        plane.uniforms.time.value = elapsed
      })
    }).onError(() => {
      console.error('Curtains plane error for:', alt)
    })

    curtains.onError(() => {
      console.error('Curtains error')
    }).onContextLost(() => {
      console.warn('Curtains context lost')
    })

    // Cleanup
    return () => {
      if (plane) {
        plane.remove()
      }
      if (curtains) {
        curtains.dispose()
      }
    }
  }, [src])

  return (
    <div className={`curtains-image-container ${className || ''}`}>
      <div ref={containerRef} className="curtains-canvas" />
      <div ref={planeElementRef} className="curtains-plane">
        <img src={src} alt={alt} crossOrigin="anonymous" />
      </div>
    </div>
  )
}

export default CurtainsImage
