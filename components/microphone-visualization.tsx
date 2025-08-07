'use client'

import { useRef, useEffect, useState } from 'react'

interface MicrophoneVisualizationProps {
  microphoneType: 'cardioid' | 'omnidirectional' | 'figure8'
  isActive: boolean
  soundDirection: number // Angle in degrees (0 = front, 90 = right, etc.)
  sensitivity: number // 0-100
  onSoundDirectionChange: (angle: number) => void // New prop for handling clicks
}

export default function MicrophoneVisualization({
  microphoneType,
  isActive,
  soundDirection,
  sensitivity,
  onSoundDirectionChange
}: MicrophoneVisualizationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const polarCanvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<number | undefined>(undefined)
  const [animationPhase, setAnimationPhase] = useState(0)
  const [personImage, setPersonImage] = useState<HTMLImageElement | null>(null)
  const [micImage, setMicImage] = useState<HTMLImageElement | null>(null)

  const canvasWidth = 400
  const canvasHeight = 400
  const centerX = canvasWidth / 2
  const centerY = canvasHeight / 2
  const micRadius = 20
  
  // Polar pattern diagram dimensions
  const polarCanvasWidth = 350
  const polarCanvasHeight = 350
  const polarCenterX = polarCanvasWidth / 2
  const polarCenterY = polarCanvasHeight / 2
  
  // Room boundaries
  const roomPadding = 50
  const roomLeft = roomPadding
  const roomRight = canvasWidth - roomPadding
  const roomTop = roomPadding
  const roomBottom = canvasHeight - roomPadding
  const roomWidth = roomRight - roomLeft
  const roomHeight = roomBottom - roomTop

  // 8 predefined positions around the microphone (closer to mic)
  const personPositions = [
    { angle: 0, x: centerX + 70, y: centerY, label: "0° (Front)" },           // Right
    { angle: 45, x: centerX + 50, y: centerY + 50, label: "45°" },            // Bottom-right
    { angle: 90, x: centerX, y: centerY + 70, label: "90° (Right)" },        // Bottom
    { angle: 135, x: centerX - 50, y: centerY + 50, label: "135°" },          // Bottom-left
    { angle: 180, x: centerX - 70, y: centerY, label: "180° (Back)" },       // Left
    { angle: 225, x: centerX - 50, y: centerY - 50, label: "225°" },          // Top-left
    { angle: 270, x: centerX, y: centerY - 70, label: "270° (Left)" },       // Top
    { angle: 315, x: centerX + 50, y: centerY - 50, label: "315°" }           // Top-right
  ]

  // Load person image on component mount
  useEffect(() => {
    const img = new Image()
    img.onload = () => {
      setPersonImage(img)
    }
    img.onerror = (error) => {
      console.error('Failed to load person image:', error)
    }
    img.src = '/person.PNG'
    
    // Load microphone image
    const micImg = new Image()
    micImg.onload = () => {
      setMicImage(micImg)
    }
    micImg.onerror = (error) => {
      console.error('Failed to load microphone image:', error)
    }
    micImg.src = '/mic.png'
  }, [])

  // Handle canvas clicks to position sound source
  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return

    const rect = canvas.getBoundingClientRect()
    const clickX = event.clientX - rect.left
    const clickY = event.clientY - rect.top

    // Check if click is within the room boundaries
    if (clickX >= roomLeft && clickX <= roomRight && 
        clickY >= roomTop && clickY <= roomBottom) {
      
      // Calculate angle from microphone to click position
      const deltaX = clickX - centerX
      const deltaY = clickY - centerY
      
      // Convert to angle in degrees (0° = right, 90° = down, 180° = left, 270° = up)
      let angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI)
      
      // Normalize angle to 0-360 range
      if (angle < 0) angle += 360
      
      // Store the actual click position for square-based positioning
      const relativeX = (clickX - roomLeft) / roomWidth // 0 to 1
      const relativeY = (clickY - roomTop) / roomHeight // 0 to 1
      
      // Update sound direction to the calculated angle
      onSoundDirectionChange(Math.round(angle))
    }
  }

  // Calculate microphone sensitivity at a given angle
  const calculateSensitivity = (sourceAngle: number, micType: string): number => {
    const normalizedAngle = ((sourceAngle % 360) + 360) % 360
    const radians = (normalizedAngle * Math.PI) / 180

    switch (micType) {
      case 'cardioid':
        // Cardioid is most sensitive at 0° (front), least at 180° (back)
        return (1 + Math.cos(radians)) / 2
      case 'omnidirectional':
        // Omnidirectional has equal sensitivity in all directions
        return 1.0
      case 'figure8':
        // Figure-8 pattern - classic bidirectional microphone pattern
        // Creates two circular lobes touching at center, zero sensitivity at sides
        const cosValue = Math.cos(radians)
        // Simple figure-8: maximum at 0° and 180°, zero at 90° and 270°
        return Math.abs(cosValue)
      default:
        return 0.5
    }
  }

  // Polar pattern coordinates for different microphone types
  const getPolarPattern = (type: string, angle: number, maxRadius: number = 120) => {
    const radians = (angle * Math.PI) / 180
    
    // Use the same sensitivity calculation to ensure consistency
    const sensitivity = calculateSensitivity(angle, type)
    const radius = maxRadius * sensitivity

    return {
      x: centerX + radius * Math.cos(radians),
      y: centerY + radius * Math.sin(radians)
    }
  }

  // Draw microphone icon
  const drawMicrophoneIcon = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const scale = 1.2
    
    // Microphone capsule (main oval body)
    ctx.fillStyle = '#1f2937'
    ctx.strokeStyle = '#000000'
    ctx.lineWidth = 2
    
    // Main capsule - oval shape
    ctx.beginPath()
    ctx.ellipse(x, y - 8 * scale, 12 * scale, 18 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    
    // Microphone handle/base
    ctx.fillStyle = '#1f2937'
    ctx.strokeStyle = '#000000'
    ctx.lineWidth = 3
    
    // U-shaped handle
    ctx.beginPath()
    ctx.arc(x, y + 15 * scale, 20 * scale, 0, Math.PI, false)
    ctx.stroke()
    
    // Handle ends (left and right)
    ctx.beginPath()
    ctx.arc(x - 20 * scale, y + 15 * scale, 4 * scale, 0, Math.PI * 2)
    ctx.fill()
    
    ctx.beginPath()
    ctx.arc(x + 20 * scale, y + 15 * scale, 4 * scale, 0, Math.PI * 2)
    ctx.fill()
    
    // Microphone stand/stem
    ctx.fillStyle = '#1f2937'
    ctx.fillRect(x - 2 * scale, y + 20 * scale, 4 * scale, 15 * scale)
    
    // Base platform
    ctx.fillStyle = '#1f2937'
    ctx.beginPath()
    ctx.ellipse(x, y + 38 * scale, 18 * scale, 4 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  const drawPolarPattern = () => {
    const canvas = polarCanvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Clear canvas
    ctx.clearRect(0, 0, polarCanvasWidth, polarCanvasHeight)

    // Draw white background
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, polarCanvasWidth, polarCanvasHeight)

    // Draw grid circles
    ctx.strokeStyle = '#e5e7eb'
    ctx.lineWidth = 1
    for (let i = 1; i <= 4; i++) {
      const radius = (i * 130) / 4
      ctx.beginPath()
      ctx.arc(polarCenterX, polarCenterY, radius, 0, Math.PI * 2)
      ctx.stroke()
    }

    // Draw grid lines (0°, 90°, 180°, 270°)
    ctx.strokeStyle = '#e5e7eb'
    ctx.lineWidth = 1
    
    // Horizontal line
    ctx.beginPath()
    ctx.moveTo(polarCenterX - 130, polarCenterY)
    ctx.lineTo(polarCenterX + 130, polarCenterY)
    ctx.stroke()
    
    // Vertical line
    ctx.beginPath()
    ctx.moveTo(polarCenterX, polarCenterY - 130)
    ctx.lineTo(polarCenterX, polarCenterY + 130)
    ctx.stroke()

    // Draw angle labels
    ctx.fillStyle = '#6b7280'
    ctx.font = '12px Arial'
    ctx.textAlign = 'center'
    
    // 0°
    ctx.fillText('0°', polarCenterX + 145, polarCenterY + 4)
    // 90°
    ctx.fillText('90°', polarCenterX, polarCenterY + 150)
    // 180°
    ctx.fillText('180°', polarCenterX - 145, polarCenterY + 4)
    // 270°
    ctx.fillText('270°', polarCenterX, polarCenterY - 140)

    // Draw gradient fill for the entire square based on sensitivity
    // Fill every pixel in the square with color based on its directional sensitivity
    const squareClipSize = 70 // Match the square boundary size
    
    // Use imageData to fill the entire square pixel by pixel
    const imageData = ctx.createImageData(squareClipSize * 2, squareClipSize * 2)
    const data = imageData.data
    
    for (let x = 0; x < squareClipSize * 2; x++) {
      for (let y = 0; y < squareClipSize * 2; y++) {
        // Calculate angle from center to this pixel
        const deltaX = x - squareClipSize
        const deltaY = y - squareClipSize
        
        if (deltaX === 0 && deltaY === 0) continue // Skip center pixel
        
        let angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI)
        if (angle < 0) angle += 360
        
        // Get sensitivity for this angle
        const s = calculateSensitivity(angle, microphoneType)
        
        // Calculate distance from center
        const distanceFromCenter = Math.sqrt(deltaX * deltaX + deltaY * deltaY)
        
        // Calculate the polar pattern boundary for this angle
        const polarPatternRadius = squareClipSize * s
        
        // Determine final sensitivity based on distance and polar pattern
        let finalSensitivity = s
        
        if (distanceFromCenter > polarPatternRadius) {
          // Outside the polar pattern boundary - significantly reduced sensitivity
          finalSensitivity = s * 0.1
        } else {
          // Inside the polar pattern - apply distance-based falloff
          // Closer to center = higher sensitivity, farther = lower sensitivity
          const distanceRatio = distanceFromCenter / polarPatternRadius
          const distanceFalloff = 1 - (distanceRatio * 0.6) // Reduce by up to 60% based on distance
          finalSensitivity = s * distanceFalloff
        }
        
        // Calculate pixel index
        const index = (y * squareClipSize * 2 + x) * 4
        
        // Set RGBA values (blue with varying alpha)
        data[index] = 59      // R
        data[index + 1] = 130 // G
        data[index + 2] = 246 // B
        data[index + 3] = Math.round((0.15 + 0.85 * finalSensitivity) * 255) // A
      }
    }
    
    // Draw the image data to the canvas
    ctx.putImageData(imageData, polarCenterX - squareClipSize, polarCenterY - squareClipSize)

    // Draw pattern outline that fits within the square
    ctx.strokeStyle = '#1f2937'
    ctx.lineWidth = 2
    ctx.beginPath()

    for (let angle = 0; angle <= 360; angle += 2) {
      const s = calculateSensitivity(angle, microphoneType)
      const scaledRadius = squareClipSize * s // Scale to fit in square
      const x = polarCenterX + Math.cos(angle * Math.PI / 180) * scaledRadius
      const y = polarCenterY + Math.sin(angle * Math.PI / 180) * scaledRadius
      
      if (angle === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    }
    
    ctx.closePath()
    ctx.stroke()

    // Draw current sound direction indicator
    if (soundDirection !== null) {
      // Calculate position based on square coordinates, not circular
      const currentAngle = soundDirection * (Math.PI / 180)
      const sensitivity = calculateSensitivity(soundDirection, microphoneType)
      
      // Use square-based positioning within the polar diagram (closer to center)
      const squareSize = 40 // Reduced from 70 to bring red line closer to center
      const deltaX = Math.cos(currentAngle) * squareSize
      const deltaY = Math.sin(currentAngle) * squareSize
      
      // Clamp to square bounds
      const clampedX = Math.max(-squareSize, Math.min(squareSize, deltaX))
      const clampedY = Math.max(-squareSize, Math.min(squareSize, deltaY))
      
      const indicatorX = polarCenterX + clampedX
      const indicatorY = polarCenterY + clampedY
      
      // Calculate sensitivity at the exact position within the polar pattern
      // Use the new square-based scaling
      const currentSensitivity = calculateSensitivity(soundDirection, microphoneType)
      const scaledPatternRadius = squareSize * currentSensitivity
      const patternSensitivity = currentSensitivity * (sensitivity / 100)
      
      // Draw line from center to current position
      ctx.strokeStyle = '#ef4444'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(polarCenterX, polarCenterY)
      ctx.lineTo(indicatorX, indicatorY)
      ctx.stroke()
      
      // Draw dot at current position
      ctx.fillStyle = '#ef4444'
      ctx.beginPath()
      ctx.arc(indicatorX, indicatorY, 4, 0, Math.PI * 2)
      ctx.fill()
      

    }
  }

  const animate = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Clear canvas
    ctx.clearRect(0, 0, canvasWidth, canvasHeight)

    // Draw white background
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvasWidth, canvasHeight)

    // Draw room walls
    ctx.strokeStyle = '#374151'
    ctx.lineWidth = 4
    ctx.strokeRect(roomLeft, roomTop, roomWidth, roomHeight)

    // Draw room corners (ceiling supports like in reference)
    ctx.fillStyle = '#1f2937'
    const cornerSize = 20
    // Top-left corner
    ctx.beginPath()
    ctx.moveTo(roomLeft, roomTop)
    ctx.lineTo(roomLeft + cornerSize, roomTop)
    ctx.lineTo(roomLeft, roomTop + cornerSize)
    ctx.closePath()
    ctx.fill()
    
    // Top-right corner
    ctx.beginPath()
    ctx.moveTo(roomRight, roomTop)
    ctx.lineTo(roomRight - cornerSize, roomTop)
    ctx.lineTo(roomRight, roomTop + cornerSize)
    ctx.closePath()
    ctx.fill()

    // Draw microphone at center using image or fallback
    if (micImage && micImage.complete && micImage.naturalHeight !== 0) {
      const micSize = 60
      ctx.drawImage(micImage, centerX - micSize / 2, centerY - micSize / 2, micSize, micSize)
    } else {
      // Fallback: use custom drawn microphone
      drawMicrophoneIcon(ctx, centerX, centerY)
    }

    // Get current person position based on sound direction
    const currentAngle = soundDirection * (Math.PI / 180)
    const personDistance = 80 // Distance from microphone center
    const currentPosition = {
      x: centerX + personDistance * Math.cos(currentAngle),
      y: centerY + personDistance * Math.sin(currentAngle)
    }
    
    // Calculate square-based position for polar diagram
    const squarePosition = {
      x: centerX + personDistance * Math.cos(currentAngle),
      y: centerY + personDistance * Math.sin(currentAngle)
    }
    
    // Draw the person at the selected position
    if (personImage) {
      const currentPos = currentPosition
      const personSize = 60
      
      // Draw white circular background for person image
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(currentPos.x, currentPos.y, personSize / 2 + 2, 0, Math.PI * 2)
      ctx.fill()
      
      // Calculate rotation angle to face 90 degrees to the left of the microphone
      const angleToMic = Math.atan2(centerY - currentPos.y, centerX - currentPos.x)
      const rotationAngle = angleToMic - Math.PI / 2 // Subtract 90 degrees (π/2 radians)
      
      // Save context for rotation
      ctx.save()
      ctx.translate(currentPos.x, currentPos.y)
      ctx.rotate(rotationAngle)
      
      // Draw person image rotated to face microphone
      ctx.globalAlpha = 1.0
      try {
        ctx.drawImage(
          personImage, 
          -personSize / 2, 
          -personSize / 2, 
          personSize, 
          personSize
        )
      } catch (error) {
        // Fallback if image fails to draw
        console.warn('Failed to draw person image, using fallback')
        ctx.fillStyle = '#6b7280'
        ctx.beginPath()
        ctx.arc(0, 0, 15, 0, Math.PI * 2)
        ctx.fill()
      }
      
      // Restore context
      ctx.restore()

      // Draw sound waves from person when active
      if (isActive) {
        const wavePhase = animationPhase
        for (let wave = 0; wave < 3; wave++) {
          const waveRadius = 20 + wave * 10 + (wavePhase % 25)
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.6 - wave * 0.2})`
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(currentPos.x, currentPos.y, waveRadius, 0, Math.PI * 2)
          ctx.stroke()
        }

        // Calculate and display sensitivity
        const currentSensitivity = calculateSensitivity(soundDirection, microphoneType)
        const adjustedSensitivity = currentSensitivity * (sensitivity / 100)

        // Draw connection line showing pickup strength
        ctx.strokeStyle = `rgba(34, 197, 94, ${adjustedSensitivity})`
        ctx.lineWidth = Math.max(2, adjustedSensitivity * 8)
        ctx.beginPath()
        ctx.moveTo(currentPos.x, currentPos.y)
        ctx.lineTo(centerX, centerY)
        ctx.stroke()

        // Sensitivity indicator around microphone
        if (adjustedSensitivity > 0.1) {
          ctx.strokeStyle = `rgba(34, 197, 94, ${adjustedSensitivity})`
          ctx.lineWidth = 4
          ctx.beginPath()
          ctx.arc(centerX, centerY, micRadius + 15, 0, Math.PI * 2)
          ctx.stroke()
        }


      }
    } else {
      // Fallback person representation while image loads
      const currentPos = currentPosition
      
      // Draw white circular background
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(currentPos.x, currentPos.y, 18, 0, Math.PI * 2)
      ctx.fill()
      
      // Draw person as circle with direction indicator
      ctx.fillStyle = '#6b7280'
      ctx.strokeStyle = '#374151'
      ctx.lineWidth = 2
      
      ctx.beginPath()
      ctx.arc(currentPos.x, currentPos.y, 15, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      
      // Draw direction indicator (small arrow pointing to microphone)
      const angleToMic = Math.atan2(centerY - currentPos.y, centerX - currentPos.x)
      const arrowSize = 8
      const arrowX = currentPos.x + Math.cos(angleToMic) * arrowSize
      const arrowY = currentPos.y + Math.sin(angleToMic) * arrowSize
      
      ctx.fillStyle = '#374151'
      ctx.beginPath()
      ctx.moveTo(arrowX, arrowY)
      ctx.lineTo(
        arrowX - Math.cos(angleToMic - 0.3) * 5, 
        arrowY - Math.sin(angleToMic - 0.3) * 5
      )
      ctx.lineTo(
        arrowX - Math.cos(angleToMic + 0.3) * 5, 
        arrowY - Math.sin(angleToMic + 0.3) * 5
      )
      ctx.closePath()
      ctx.fill()
    }

    // Draw microphone type label
    ctx.fillStyle = '#1f2937'
    ctx.font = 'bold 12px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(microphoneType.toUpperCase(), centerX, roomBottom + 35)

    // Update animation phase
    setAnimationPhase(prev => prev + 2)

    frameRef.current = requestAnimationFrame(animate)
  }

  useEffect(() => {
    frameRef.current = requestAnimationFrame(animate)
    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
      }
    }
  }, [microphoneType, isActive, soundDirection, sensitivity, animationPhase])

  useEffect(() => {
    drawPolarPattern()
  }, [microphoneType, soundDirection])

  return (
    <div className="flex flex-col items-center">
      <canvas
        ref={canvasRef}
        width={canvasWidth}
        height={canvasHeight}
        onClick={handleCanvasClick}
        className="border rounded-lg bg-white shadow-sm cursor-pointer"
      />
      
      {/* Polar Pattern Diagram */}
      <div className="mt-4 p-3 border rounded-lg bg-white shadow-sm">
        <h4 className="text-sm font-semibold text-gray-700 mb-2 text-center">
          Polar Pattern - {microphoneType.charAt(0).toUpperCase() + microphoneType.slice(1)}
        </h4>
        <canvas
          ref={polarCanvasRef}
          width={polarCanvasWidth}
          height={polarCanvasHeight}
          className="border rounded bg-white"
        />
      </div>
      
      <div className="mt-2 text-xs text-gray-600 text-center max-w-sm">
        <div className="mb-1">
          {microphoneType === 'cardioid' && 'Most sensitive to sounds from the front (0°)'}
          {microphoneType === 'omnidirectional' && 'Equally sensitive to sounds from all directions'}
          {microphoneType === 'figure8' && 'Sensitive to front (0°) and back (180°), rejects sides'}
        </div>
        <div className="text-blue-600 font-medium">
          Click anywhere in the room to position the person at any angle
        </div>
      </div>
    </div>
  )
}
