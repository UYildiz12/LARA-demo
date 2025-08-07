'use client'

import { useEffect, useState, useRef } from 'react'

interface RoomVisualizationProps {
  roomSize: number
  isPlaying: boolean
  isRecording: boolean
  frequencyData: Uint8Array
  audioContext?: AudioContext
  sourceNode?: AudioNode
  materialType?: 'treated' | 'mixed' | 'hard'
}

interface AudioReverbSettings {
  roomSize: number
  dampening: number
  preDelay: number
  convolutionBuffer?: AudioBuffer
  materialType?: 'treated' | 'mixed' | 'hard'
}

interface WebAudioState {
  context: AudioContext | null
  convolver: ConvolverNode | null
  impulseResponse: AudioBuffer | null
  reverbSettings: AudioReverbSettings
}

interface Wave {
  id: number
  x: number
  y: number
  vx: number       // unit vector * pixelsPerSecond
  vy: number
  amp: number      // 0-1 perceptual loudness
  freqIdx: number  // for colour & absorption
  order: number    // # of bounces so far
  birthTime: number
  pathLength: number // Total distance traveled
  lastBounceTime: number // Time of last bounce for flutter echo detection
  renderLevel: number // LOD level for performance optimization
  hitBoundaries?: Set<string> // Track which boundaries have been hit to avoid duplicates
  reflectionAngle?: number // Angle for directional reflections
  isDirectional?: boolean // Whether this is a directional reflection
}

interface RenderCache {
  gradient: CanvasGradient | null
  materialColors: { [key: string]: string }
  colorCache: Map<string, string>
}

export default function RoomVisualization({ 
  roomSize, 
  isPlaying, 
  isRecording, 
  frequencyData, 
  audioContext, 
  sourceNode,
  materialType = 'mixed' // Default to mixed if not specified
}: RoomVisualizationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<number | undefined>(undefined)
  const wavesRef = useRef<Wave[]>([])
  const lastTimeRef = useRef<number>(0)
  const [waveId, setWaveId] = useState(0)
  
  // Performance monitoring and optimization
  const performanceRef = useRef({
    frameTime: 0,
    frameCount: 0,
    adaptiveQuality: 1.0, // 1.0 = full quality, 0.5 = reduced quality
    lastFpsUpdate: 0,
    targetFps: 60
  })
  
  // Render cache for performance optimization
  const renderCacheRef = useRef<RenderCache>({
    gradient: null,
    materialColors: {},
    colorCache: new Map()
  })

  // Web Audio synchronization state
  const webAudioRef = useRef<WebAudioState>({
    context: null,
    convolver: null,
    impulseResponse: null,
    reverbSettings: {
      roomSize: roomSize,
      dampening: 0.3,
      preDelay: 0.03,
      convolutionBuffer: undefined
    }
  })

  // Calculate realistic room parameters
  const roomScale = 0.2 + (Math.pow(roomSize / 100, 0.6) * 0.7)
  const roomWidth = 300 * roomScale
  const roomHeight = 300 * roomScale
  const centerX = 200
  const centerY = 200
  const canvasWidth = 400
  const canvasHeight = 400
  
  // Room boundaries
  const left = centerX - roomWidth / 2
  const right = centerX + roomWidth / 2
  const top = centerY - roomHeight / 2
  const bottom = centerY + roomHeight / 2
  
  const soundSpeed = 50 + (roomSize / 100) * 80 // Balanced speed - not too fast, not too slow
  const waveInterval = Math.max(400, 800 - (roomSize * 2)) // More responsive spawning

  // Calculate proper reflection angle based on law of reflection
  const calculateReflectionAngle = (
    sourceX: number, 
    sourceY: number, 
    hitX: number, 
    hitY: number, 
    wallType: 'left' | 'right' | 'top' | 'bottom' | 'corner'
  ): number => {
    // Incident angle from source to hit point
    const incidentAngle = Math.atan2(hitY - sourceY, hitX - sourceX)
    
    switch (wallType) {
      case 'left':
        // Reflect off vertical wall (flip horizontal component)
        return Math.PI - incidentAngle
      case 'right':
        // Reflect off vertical wall (flip horizontal component)
        return Math.PI - incidentAngle
      case 'top':
        // Reflect off horizontal wall (flip vertical component)
        return -incidentAngle
      case 'bottom':
        // Reflect off horizontal wall (flip vertical component)
        return -incidentAngle
      case 'corner':
        // Corner reflection - reverse direction
        return incidentAngle + Math.PI
      default:
        return incidentAngle + Math.PI
    }
  }

  // Calculate wave interference at a point
  const calculateInterference = (x: number, y: number, currentTime: number): number => {
    let totalAmplitude = 0
    let phase = 0
    
    // Check all active waves for interference
    wavesRef.current.forEach(wave => {
      const age = (currentTime - wave.birthTime) / 1000
      const waveRadius = age * soundSpeed * (wave.order === 0 ? 1 : 0.6)
      const distance = Math.sqrt((x - wave.x) ** 2 + (y - wave.y) ** 2)
      
      // Check if this point is within the wave's current radius
      if (Math.abs(distance - waveRadius) < 5) {
        // Calculate phase based on distance and frequency
        const wavelength = soundSpeed / (wave.freqIdx * 10 + 50) // Rough wavelength calculation
        const wavePhase = (distance / wavelength) * 2 * Math.PI
        
        // Add amplitude with phase consideration
        totalAmplitude += wave.amp * Math.cos(wavePhase + phase)
        phase += wavePhase
      }
    })
    
    return Math.abs(totalAmplitude) // Return magnitude of interference
  }

  // Enhanced frequency analysis
  const getFrequencyInfo = () => {
    if (frequencyData.length === 0) return { dominantFreq: 0, intensity: 0, avgIntensity: 0 }
    
    let maxIndex = 0
    let maxValue = 0
    let totalIntensity = 0
    const usableBins = Math.min(frequencyData.length, 256) // Use actual available bins
    
    // Find dominant frequency and calculate average intensity
    for (let i = 1; i < usableBins; i++) { // Skip DC component
      totalIntensity += frequencyData[i]
      if (frequencyData[i] > maxValue) {
        maxValue = frequencyData[i]
        maxIndex = i
      }
    }
    
    const avgIntensity = totalIntensity / (usableBins - 1) // Exclude DC component from average
    
    return {
      dominantFreq: maxIndex,
      intensity: maxValue,
      avgIntensity: avgIntensity
    }
  }

  // Simple wave color mapping based on source
  const getWaveColor = (freqIdx: number, intensity: number): string => {
    let alpha: number
    
    if (freqIdx === 0) {
      // Person's original waves - high intensity (bright blue)
      alpha = Math.min(0.95, Math.max(0.7, intensity / 255))
      return `rgba(59, 130, 246, ${alpha})`
    } else if (freqIdx === 1) {
      // Treated room reflections - lower intensity
      alpha = Math.min(0.6, Math.max(0.3, intensity / 255))
      return `rgba(34, 197, 94, ${alpha})`
    } else if (freqIdx === 2) {
      // Mixed room reflections - lower intensity
      alpha = Math.min(0.6, Math.max(0.3, intensity / 255))
      return `rgba(234, 179, 8, ${alpha})`
    } else if (freqIdx === 3) {
      // Hard room reflections - lower intensity
      alpha = Math.min(0.6, Math.max(0.3, intensity / 255))
      return `rgba(239, 68, 68, ${alpha})`
    } else {
      // Fallback - white
      alpha = Math.min(0.9, Math.max(0.3, intensity / 255))
      return `rgba(255, 255, 255, ${alpha})`
    }
  }

  // Enhanced wall absorption with material properties
  const wallAbsorption = (freqIdx: number) => {
    const normalizedFreq = freqIdx / 256
    
    // Use the user-selected material type instead of calculating from room size
    let baseAbsorption, freqResponse
    switch (materialType) {
      case 'treated': // Soft furnishing and acoustic treatment
        baseAbsorption = 0.3
        freqResponse = 0.4 + normalizedFreq * 0.3 // 0.4-0.7 range
        break
      case 'mixed': // Mixed materials (typical living spaces)
        baseAbsorption = 0.2
        freqResponse = 0.2 + normalizedFreq * 0.5 // 0.2-0.7 range
        break
      case 'hard': // Hard surfaces (concrete, tile, glass)
        baseAbsorption = 0.05
        freqResponse = 0.05 + normalizedFreq * 0.3 // 0.05-0.35 range
        break
    }
    
    // Room geometry effect (longer rooms have edge diffraction)
    const aspectRatio = roomWidth / roomHeight
    const geometryFactor = Math.abs(aspectRatio - 1) * 0.1 // Non-square rooms have more complex reflections
    
    return Math.min(0.9, baseAbsorption + freqResponse + geometryFactor)
  }

  // Advanced diffusion coefficient for scattering
  const diffusionCoefficient = (freqIdx: number) => {
    const normalizedFreq = freqIdx / 256
    // Higher frequencies scatter more due to surface irregularities
    return 0.1 + normalizedFreq * 0.3
  }

  // Performance optimization functions
  const updatePerformanceMetrics = (frameTime: number) => {
    const perf = performanceRef.current
    perf.frameTime = frameTime
    perf.frameCount++
    
    // Update adaptive quality every second
    if (frameTime - perf.lastFpsUpdate > 1000) {
      const fps = perf.frameCount / ((frameTime - perf.lastFpsUpdate) / 1000)
      perf.frameCount = 0
      perf.lastFpsUpdate = frameTime
      
      // Adjust quality based on performance
      if (fps < perf.targetFps * 0.8) {
        perf.adaptiveQuality = Math.max(0.3, perf.adaptiveQuality - 0.1)
      } else if (fps > perf.targetFps * 0.95) {
        perf.adaptiveQuality = Math.min(1.0, perf.adaptiveQuality + 0.05)
      }
    }
  }

  // Optimized color caching
  const getCachedColor = (freqIndex: number, intensity: number): string => {
    const cache = renderCacheRef.current.colorCache
    const key = `${freqIndex}-${Math.floor(intensity / 16)}` // Reduce cache granularity
    
    if (cache.has(key)) {
      return cache.get(key)!
    }
    
    const color = getWaveColor(freqIndex, intensity)
    
    // Limit cache size to prevent memory issues
    if (cache.size > 200) {
      const firstKey = cache.keys().next().value
      if (firstKey) cache.delete(firstKey)
    }
    
    cache.set(key, color)
    return color
  }

  // LOD (Level of Detail) system for waves
  const updateWaveRenderLevel = (wave: Wave) => {
    const quality = performanceRef.current.adaptiveQuality
    
    if (wave.amp > 0.15 && wave.order < 3) {
      wave.renderLevel = Math.floor(quality * 3) // 0-3 for high energy waves
    } else if (wave.amp > 0.05) {
      wave.renderLevel = Math.floor(quality * 2) // 0-2 for medium energy waves  
    } else {
      wave.renderLevel = Math.floor(quality * 1) // 0-1 for low energy waves
    }
  }

  // Web Audio impulse response generation
  const generateImpulseResponse = (
    audioContext: AudioContext,
    roomSize: number,
    dampening: number,
    preDelay: number,
    materialType: 'treated' | 'mixed' | 'hard'
  ): AudioBuffer => {
    const sampleRate = audioContext.sampleRate
    
    // Material affects reverb tail length - size is still the primary factor
    let materialLengthMultiplier: number
    switch (materialType) {
      case 'treated':
        materialLengthMultiplier = 0.7 // Shorter reverb tail for soft materials
        break
      case 'mixed':
        materialLengthMultiplier = 1.0 // Baseline reverb tail
        break
      case 'hard':
        materialLengthMultiplier = 1.4 // Longer reverb tail for hard materials
        break
    }
    
    const baseLength = 0.5 + roomSize / 100 * 4 // 0.5-4.5 seconds based on room size
    const length = Math.floor(sampleRate * baseLength * materialLengthMultiplier)
    const impulse = audioContext.createBuffer(2, length, sampleRate)
    
    // Get material properties for realistic impulse response
    const absorption = wallAbsorption(128) // Use 1kHz absorption as reference
    
    for (let channel = 0; channel < 2; channel++) {
      const channelData = impulse.getChannelData(channel)
      
      // Calculate room dimensions in meters (approximate)
      const roomWidthM = (roomWidth / 100) * 3 // Convert pixels to rough meters
      const roomHeightM = (roomHeight / 100) * 3
      const roomVolume = roomWidthM * roomHeightM * 2.5 // Assume 2.5m ceiling
      
      // Generate impulse based on acoustic physics
      const preDelayFrames = Math.floor(preDelay * sampleRate)
      
      for (let i = 0; i < length; i++) {
        if (i < preDelayFrames) {
          channelData[i] = 0 // Pre-delay silence
          continue
        }
        
        const time = (i - preDelayFrames) / sampleRate
        const distance = time * 343 // Speed of sound in m/s
        
        // Early reflections (first 80ms)
        if (time < 0.08) {
          let amplitude = 0
          
          // Direct path
          if (i === preDelayFrames) {
            amplitude += 1.0
          }
          
          // First-order reflections with material-specific characteristics
          const wallDelays = [
            roomWidthM / 343,  // Left/right walls
            roomHeightM / 343, // Top/bottom walls
            Math.sqrt(roomWidthM * roomWidthM + roomHeightM * roomHeightM) / 343 // Diagonal
          ]
          
          // Material affects early reflection density and character
          let reflectionDensity: number
          let reflectionScatter: number
          switch (materialType) {
            case 'treated':
              reflectionDensity = 0.6 // Fewer, more diffused reflections
              reflectionScatter = 0.8 // More scattered/diffused
              break
            case 'mixed':
              reflectionDensity = 1.0 // Baseline reflections
              reflectionScatter = 0.5 // Moderate scattering
              break
            case 'hard':
              reflectionDensity = 1.5 // More distinct reflections
              reflectionScatter = 0.2 // Less scattered, more specular
              break
          }
          
          wallDelays.forEach((delay, index) => {
            const delayFrames = Math.floor(delay * sampleRate)
            if (Math.abs(i - preDelayFrames - delayFrames) < 2) {
              const reflectionLoss = 1 - absorption * (1 + index * 0.1)
              const materialCharacter = reflectionDensity * (Math.random() * reflectionScatter + (1 - reflectionScatter))
              amplitude += reflectionLoss * 0.7 * materialCharacter
            }
          })
          
          channelData[i] = amplitude
        } else {
          // Late reverb (diffuse field) with material characteristics
          
          // Material affects RT60 (reverberation time)
          let materialT60Multiplier: number
          switch (materialType) {
            case 'treated':
              materialT60Multiplier = 0.6 // Shorter RT60 for soft materials
              break
            case 'mixed':
              materialT60Multiplier = 1.0 // Baseline RT60
              break
            case 'hard':
              materialT60Multiplier = 1.6 // Longer RT60 for hard materials
              break
          }
          
          const baseT60 = 0.5 + (Math.pow(roomSize / 100, 1.2) * 5) // Base RT60 calculation
          const t60 = baseT60 * materialT60Multiplier
          const decayRate = Math.log(1000) / t60 // -60dB decay rate
          
          // Exponential decay with noise for diffuse reverb
          const baseDecay = Math.exp(-decayRate * time)
          const noise = (Math.random() - 0.5) * 2
          
          // Material-specific frequency decay characteristics
          let hfDecayMultiplier: number
          let lfDecayMultiplier: number
          switch (materialType) {
            case 'treated':
              hfDecayMultiplier = 3.0 // High frequencies decay much faster
              lfDecayMultiplier = 0.8 // Low frequencies decay slower
              break
            case 'mixed':
              hfDecayMultiplier = 2.0 // Moderate HF decay
              lfDecayMultiplier = 0.7 // Baseline LF decay
              break
            case 'hard':
              hfDecayMultiplier = 1.2 // High frequencies linger longer
              lfDecayMultiplier = 0.6 // Low frequencies also linger
              break
          }
          
          // Frequency-dependent decay 
          const hfDecay = Math.exp(-decayRate * time * hfDecayMultiplier)
          const lfDecay = Math.exp(-decayRate * time * lfDecayMultiplier)
          
          // Mix frequency responses with material characteristics
          let amplitude = baseDecay * noise * 0.3
          amplitude *= 0.7 * lfDecay + 0.3 * hfDecay
          
          // Add modal resonances for realism - affected by materials
          const modalFreqs = [60, 120, 200, 350, 500] // Typical room modes
          modalFreqs.forEach(freq => {
            // Soft materials dampen modal resonances more
            const modalDamping = materialType === 'treated' ? 0.05 : 
                               materialType === 'mixed' ? 0.1 : 0.15
            const modal = Math.sin(2 * Math.PI * freq * time) * baseDecay * modalDamping
            amplitude += modal
          })
          
          channelData[i] = amplitude * dampening
        }
      }
    }
    
    return impulse
  }

  // Synchronize visual reverb with Web Audio
  const syncWithWebAudio = () => {
    if (!audioContext || !sourceNode) return
    
    const webAudio = webAudioRef.current
    
    // Material-based dampening adjustments
    let materialDampening: number
    switch (materialType) {
      case 'treated':
        materialDampening = 0.4 + (wallAbsorption(128) * 0.6) // More dampening for soft materials
        break
      case 'mixed':
        materialDampening = 0.2 + (wallAbsorption(128) * 0.6) // Balanced dampening
        break
      case 'hard':
        materialDampening = 0.1 + (wallAbsorption(128) * 0.4) // Less dampening for hard materials
        break
    }
    
    // Update reverb settings
    webAudio.reverbSettings = {
      roomSize: roomSize,
      dampening: materialDampening, // Use material-based dampening
      preDelay: Math.max(0.01, roomSize / 1000), // Larger rooms have longer pre-delay
      convolutionBuffer: undefined
    }
    
    // Store previous material type to detect changes
    const previousMaterialType = webAudio.reverbSettings.materialType || 'mixed'
    
    // Generate new impulse response if room or material changed significantly
    if (!webAudio.impulseResponse || 
        Math.abs(webAudio.reverbSettings.roomSize - roomSize) > 5 ||
        previousMaterialType !== materialType) {
      
      webAudio.context = audioContext
      webAudio.impulseResponse = generateImpulseResponse(
        audioContext,
        roomSize,
        webAudio.reverbSettings.dampening,
        webAudio.reverbSettings.preDelay,
        materialType // Pass material type to impulse response generation
      )
      
      // Create or update convolver
      if (!webAudio.convolver) {
        webAudio.convolver = audioContext.createConvolver()
      }
      
      webAudio.convolver.buffer = webAudio.impulseResponse
      webAudio.reverbSettings.roomSize = roomSize
      webAudio.reverbSettings.materialType = materialType // Store material type
    }
  }

  // Calculate expected reverb timing for visual synchronization
  const getReverbTiming = (pathLength: number): number => {
    const speedOfSound = 343 // m/s
    const pixelsToMeters = 0.03 // Rough conversion
    const distanceM = pathLength * pixelsToMeters
    const timeDelay = distanceM / speedOfSound
    
    return timeDelay * 1000 // Convert to milliseconds
  }

  // Simplified wave spawning for expanding rings from center
  const spawnSynchronizedWaves = (freqInfo: any) => {
    const currentTime = performance.now()
    
    // Create expanding wave rings from the center (person)
    setWaveId(prev => prev + 1)
    
    const newWave: Wave = {
      id: waveId,
      x: centerX, // Always start from center (person)
      y: centerY,
      vx: 0, // No movement - this is an expanding ring
      vy: 0,
      amp: Math.max(0.6, freqInfo.intensity / 255), // Wave strength
      freqIdx: 0, // Use 0 to indicate person's wave (will be rendered green)
      order: 0,
      birthTime: currentTime,
      pathLength: 0,
      lastBounceTime: currentTime,
      renderLevel: 2
    }
    
    wavesRef.current.push(newWave)
  }

  // Enhanced wave spawning with multiple frequency components
  const spawnWaves = (freqInfo: any) => {
    const currentTime = performance.now()
    const baseNumRays = 12 + Math.floor(roomSize / 10) // More rays for larger rooms
    
    // Spawn primary frequency rays
    for (let i = 0; i < baseNumRays; i++) {
      const angle = (i / baseNumRays) * Math.PI * 2
      const speed = soundSpeed
      
      // Add slight randomization for more natural propagation
      const angleJitter = (Math.random() - 0.5) * 0.2
      const actualAngle = angle + angleJitter
      
      setWaveId(prev => prev + 1)
      
      const newWave: Wave = {
        id: waveId + i,
        x: centerX,
        y: centerY,
        vx: Math.cos(actualAngle) * speed,
        vy: Math.sin(actualAngle) * speed,
        amp: (freqInfo.intensity / 255) * (0.8 + Math.random() * 0.4), // Slight amplitude variation
        freqIdx: freqInfo.dominantFreq,
        order: 0,
        birthTime: currentTime,
        pathLength: 0,
        lastBounceTime: currentTime,
        renderLevel: 2 // Start with high quality
      }
      
      wavesRef.current.push(newWave)
    }
    
    // Spawn harmonic frequencies for richer sound visualization
    if (freqInfo.intensity > 100) { // Only for strong signals
      const harmonics = [2, 3, 4] // Common harmonics
      
      harmonics.forEach((harmonic, idx) => {
        const harmonicFreq = Math.min(255, freqInfo.dominantFreq * harmonic)
        const harmonicRays = Math.max(3, baseNumRays / (harmonic + 1))
        
        for (let i = 0; i < harmonicRays; i++) {
          const angle = (i / harmonicRays) * Math.PI * 2 + (idx * Math.PI / 6) // Offset each harmonic
          const speed = soundSpeed
          
          setWaveId(prev => prev + 1)
          
          const harmonicWave: Wave = {
            id: waveId + 1000 + idx * 100 + i,
            x: centerX,
            y: centerY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            amp: (freqInfo.intensity / 255) * (0.3 / harmonic), // Harmonics are weaker
            freqIdx: harmonicFreq,
            order: 0,
            birthTime: currentTime + idx * 50, // Slight delay for harmonics
            pathLength: 0,
            lastBounceTime: currentTime + idx * 50,
            renderLevel: 1 // Start with medium quality for harmonics
          }
          
          wavesRef.current.push(harmonicWave)
        }
      })
    }
  }

  // Flutter echo detection and mitigation
  const detectFlutterEcho = (w: Wave, currentTime: number) => {
    const timeSinceLastBounce = currentTime - w.lastBounceTime
    const isParallelWalls = (w.vx === 0 || w.vy === 0) // Bouncing between parallel walls
    const rapidBounces = timeSinceLastBounce < 50 && w.order > 2
    
    return isParallelWalls && rapidBounces
  }

  // Physics update for expanding wave rings with realistic boundaries
  const updatePhysics = (dt: number) => {
    const newWaves: Wave[] = []
    const currentTime = performance.now()
    
    for (const w of wavesRef.current) {
      const age = (currentTime - w.birthTime) / 1000
      const waveRadius = age * soundSpeed
      
      // Calculate maximum possible radius before hitting walls or corners
      const distanceToWalls = [
        w.x - left,     // Distance to left wall
        right - w.x,    // Distance to right wall  
        w.y - top,      // Distance to top wall
        bottom - w.y    // Distance to bottom wall
      ]
      
      // Calculate distances to corners
      const topLeftDist = Math.sqrt((w.x - left) ** 2 + (w.y - top) ** 2)
      const topRightDist = Math.sqrt((w.x - right) ** 2 + (w.y - top) ** 2)
      const bottomLeftDist = Math.sqrt((w.x - left) ** 2 + (w.y - bottom) ** 2)
      const bottomRightDist = Math.sqrt((w.x - right) ** 2 + (w.y - bottom) ** 2)
      
      const minDistanceToWall = Math.min(...distanceToWalls)
      const minDistanceToCorner = Math.min(topLeftDist, topRightDist, bottomLeftDist, bottomRightDist)
      
      // Use the minimum of wall or corner distance
      const minDistance = Math.min(minDistanceToWall, minDistanceToCorner)
      
      // Only create reflections if wave hits a boundary (allow multiple orders)
      if (waveRadius >= minDistance && minDistance > 2) {
        // Allow multiple reflections for realistic acoustics
        const maxReflectionOrder = 3
        
        if (w.order < maxReflectionOrder) {
          // Mark this wave as having created reflections
          const wasOriginal = w.order === 0
          if (wasOriginal) w.order = 1
          
          // Use a more generous tolerance for detecting multiple simultaneous hits
          const tolerance = 12
        
        // Check all boundaries that are hit within tolerance
        const leftDist = w.x - left
        const rightDist = right - w.x
        const topDist = w.y - top
        const bottomDist = bottom - w.y
        
        const topLeftDist = Math.sqrt((w.x - left) ** 2 + (w.y - top) ** 2)
        const topRightDist = Math.sqrt((w.x - right) ** 2 + (w.y - top) ** 2)
        const bottomLeftDist = Math.sqrt((w.x - left) ** 2 + (w.y - bottom) ** 2)
        const bottomRightDist = Math.sqrt((w.x - right) ** 2 + (w.y - bottom) ** 2)
        
        // Track which boundaries have been hit to avoid duplicate reflections
        if (!w.hitBoundaries) {
          w.hitBoundaries = new Set()
        }
        
        // Create reflections from all boundaries hit within tolerance (avoid duplicates)
        
        // Get wall color for reflections - all reflections use room material color
        let wallFreqIdx: number
        switch (materialType) {
          case 'treated':
            wallFreqIdx = 1  // Use 1 to indicate treated room reflection
            break
          case 'mixed':
            wallFreqIdx = 2  // Use 2 to indicate mixed room reflection
            break
          case 'hard':
            wallFreqIdx = 3  // Use 3 to indicate hard room reflection
            break
        }
        
        // Left wall
        if (Math.abs(leftDist - waveRadius) <= tolerance && !w.hitBoundaries.has('left')) {
          w.hitBoundaries.add('left')
          const reflectionAngle = calculateReflectionAngle(centerX, centerY, left + 8, w.y, 'left')
          setWaveId(prev => prev + 1)
          newWaves.push({
            id: waveId + 1000,
            x: left + 8,
            y: w.y,
            vx: 0, // No movement - expanding arc from reflection point
            vy: 0,
            amp: w.amp * 0.7 * (1 - wallAbsorption(w.freqIdx)), // Apply material absorption
            freqIdx: wallFreqIdx,
            order: w.order + 1,
            birthTime: currentTime,
            pathLength: 0,
            lastBounceTime: currentTime,
            renderLevel: 2,
            reflectionAngle: reflectionAngle,
            isDirectional: true
          })
        }
        
        // Right wall
        if (Math.abs(rightDist - waveRadius) <= tolerance && !w.hitBoundaries.has('right')) {
          w.hitBoundaries.add('right')
          const reflectionAngle = calculateReflectionAngle(centerX, centerY, right - 8, w.y, 'right')
          setWaveId(prev => prev + 1)
          newWaves.push({
            id: waveId + 2000,
            x: right - 8,
            y: w.y,
            vx: 0,
            vy: 0,
            amp: w.amp * 0.7 * (1 - wallAbsorption(w.freqIdx)),
            freqIdx: wallFreqIdx,
            order: w.order + 1,
            birthTime: currentTime,
            pathLength: 0,
            lastBounceTime: currentTime,
            renderLevel: 2,
            reflectionAngle: reflectionAngle,
            isDirectional: true
          })
        }
        
        // Top wall
        if (Math.abs(topDist - waveRadius) <= tolerance && !w.hitBoundaries.has('top')) {
          w.hitBoundaries.add('top')
          const reflectionAngle = calculateReflectionAngle(centerX, centerY, w.x, top + 8, 'top')
          setWaveId(prev => prev + 1)
          newWaves.push({
            id: waveId + 3000,
            x: w.x,
            y: top + 8,
            vx: 0,
            vy: 0,
            amp: w.amp * 0.7 * (1 - wallAbsorption(w.freqIdx)),
            freqIdx: wallFreqIdx,
            order: w.order + 1,
            birthTime: currentTime,
            pathLength: 0,
            lastBounceTime: currentTime,
            renderLevel: 2,
            reflectionAngle: reflectionAngle,
            isDirectional: true
          })
        }
        
        // Bottom wall
        if (Math.abs(bottomDist - waveRadius) <= tolerance && !w.hitBoundaries.has('bottom')) {
          w.hitBoundaries.add('bottom')
          const reflectionAngle = calculateReflectionAngle(centerX, centerY, w.x, bottom - 8, 'bottom')
          setWaveId(prev => prev + 1)
          newWaves.push({
            id: waveId + 4000,
            x: w.x,
            y: bottom - 8,
            vx: 0,
            vy: 0,
            amp: w.amp * 0.7 * (1 - wallAbsorption(w.freqIdx)),
            freqIdx: wallFreqIdx,
            order: w.order + 1,
            birthTime: currentTime,
            pathLength: 0,
            lastBounceTime: currentTime,
            renderLevel: 2,
            reflectionAngle: reflectionAngle,
            isDirectional: true
          })
        }
        
        // Top-left corner
        if (Math.abs(topLeftDist - waveRadius) <= tolerance && !w.hitBoundaries.has('topLeft')) {
          w.hitBoundaries.add('topLeft')
          const reflectionAngle = calculateReflectionAngle(centerX, centerY, left + 12, top + 12, 'corner')
          setWaveId(prev => prev + 1)
          newWaves.push({
            id: waveId + 5000,
            x: left + 12,
            y: top + 12,
            vx: 0,
            vy: 0,
            amp: w.amp * 0.6 * (1 - wallAbsorption(w.freqIdx)),
            freqIdx: wallFreqIdx,
            order: w.order + 1,
            birthTime: currentTime,
            pathLength: 0,
            lastBounceTime: currentTime,
            renderLevel: 2,
            reflectionAngle: reflectionAngle,
            isDirectional: true
          })
        }
        
        // Top-right corner
        if (Math.abs(topRightDist - waveRadius) <= tolerance && !w.hitBoundaries.has('topRight')) {
          w.hitBoundaries.add('topRight')
          const reflectionAngle = calculateReflectionAngle(centerX, centerY, right - 12, top + 12, 'corner')
          setWaveId(prev => prev + 1)
          newWaves.push({
            id: waveId + 6000,
            x: right - 12,
            y: top + 12,
            vx: 0,
            vy: 0,
            amp: w.amp * 0.6 * (1 - wallAbsorption(w.freqIdx)),
            freqIdx: wallFreqIdx,
            order: w.order + 1,
            birthTime: currentTime,
            pathLength: 0,
            lastBounceTime: currentTime,
            renderLevel: 2,
            reflectionAngle: reflectionAngle,
            isDirectional: true
          })
        }
        
        // Bottom-left corner
        if (Math.abs(bottomLeftDist - waveRadius) <= tolerance && !w.hitBoundaries.has('bottomLeft')) {
          w.hitBoundaries.add('bottomLeft')
          const reflectionAngle = calculateReflectionAngle(centerX, centerY, left + 12, bottom - 12, 'corner')
          setWaveId(prev => prev + 1)
          newWaves.push({
            id: waveId + 7000,
            x: left + 12,
            y: bottom - 12,
            vx: 0,
            vy: 0,
            amp: w.amp * 0.6 * (1 - wallAbsorption(w.freqIdx)),
            freqIdx: wallFreqIdx,
            order: w.order + 1,
            birthTime: currentTime,
            pathLength: 0,
            lastBounceTime: currentTime,
            renderLevel: 2,
            reflectionAngle: reflectionAngle,
            isDirectional: true
          })
        }
        
        // Bottom-right corner
        if (Math.abs(bottomRightDist - waveRadius) <= tolerance && !w.hitBoundaries.has('bottomRight')) {
          w.hitBoundaries.add('bottomRight')
          const reflectionAngle = calculateReflectionAngle(centerX, centerY, right - 12, bottom - 12, 'corner')
          setWaveId(prev => prev + 1)
          newWaves.push({
            id: waveId + 8000,
            x: right - 12,
            y: bottom - 12,
            vx: 0,
            vy: 0,
            amp: w.amp * 0.6 * (1 - wallAbsorption(w.freqIdx)),
            freqIdx: wallFreqIdx,
            order: w.order + 1,
            birthTime: currentTime,
            pathLength: 0,
            lastBounceTime: currentTime,
            renderLevel: 2,
            reflectionAngle: reflectionAngle,
            isDirectional: true
          })
        }
        }
      }
      
      // Don't move reflected waves - they expand from their reflection points
      // (Remove the movement code since reflections are now expanding arcs from fixed points)
      
      // Apply realistic energy decay
      w.amp *= 0.998 // Even slower decay so reflections stay visible longer
      
      // For expanding waves (order 0), keep them until they reach the farthest possible boundary
      // For moving waves (order > 0), keep them while they're traveling back
      if (w.order === 0) {
        // Calculate the maximum possible distance the wave could travel (to farthest corner)
        const maxPossibleRadius = Math.max(
          Math.sqrt((centerX - left) ** 2 + (centerY - top) ** 2),      // Top-left corner
          Math.sqrt((centerX - right) ** 2 + (centerY - top) ** 2),     // Top-right corner
          Math.sqrt((centerX - left) ** 2 + (centerY - bottom) ** 2),   // Bottom-left corner
          Math.sqrt((centerX - right) ** 2 + (centerY - bottom) ** 2)   // Bottom-right corner
        )
        
        // Keep the wave expanding until it reaches the farthest corner or fades significantly
        if (w.amp > 0.03 && waveRadius <= maxPossibleRadius + 10) {
          newWaves.push(w)
        }
      } else {
        // Keep reflected waves until they fade or their expansion reaches a reasonable size
        const age = (currentTime - w.birthTime) / 1000
        const reflectedRadius = age * soundSpeed * 0.6 // Match the slower reflection speed
        const maxReflectionRadius = Math.min(roomWidth, roomHeight) / 2 // Don't let reflections get too big
        
        if (w.amp > 0.02 && reflectedRadius <= maxReflectionRadius) {
          newWaves.push(w)
        }
      }
    }
    
    wavesRef.current = newWaves
  }

  // High-performance canvas rendering with LOD and caching
  const render = (ctx: CanvasRenderingContext2D, currentTime: number) => {
    const startTime = performance.now()
    const quality = performanceRef.current.adaptiveQuality
    
    // Clear canvas
    ctx.clearRect(0, 0, canvasWidth, canvasHeight)
    
    // Use cached gradient if available
    if (!renderCacheRef.current.gradient) {
      const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(roomWidth, roomHeight))
      gradient.addColorStop(0, 'rgb(20, 30, 50)') // Center
      gradient.addColorStop(0.7, 'rgb(15, 23, 42)') // Middle
      gradient.addColorStop(1, 'rgb(8, 15, 30)') // Edges
      renderCacheRef.current.gradient = gradient
    }
    
    ctx.fillStyle = renderCacheRef.current.gradient
    ctx.fillRect(0, 0, canvasWidth, canvasHeight)
    
    // Draw acoustic zones based on room size and materials (cached colors)
    if (!renderCacheRef.current.materialColors[materialType]) {
      let boundaryColor, boundaryWidth
      switch (materialType) {
        case 'treated':
          boundaryColor = 'rgba(34, 197, 94, 0.8)' // Green for soft materials
          boundaryWidth = 4
          break
        case 'mixed':
          boundaryColor = 'rgba(234, 179, 8, 0.8)' // Yellow for mixed
          boundaryWidth = 3
          break
        case 'hard':
          boundaryColor = 'rgba(239, 68, 68, 0.8)' // Red for hard materials
          boundaryWidth = 2
          break
      }
      renderCacheRef.current.materialColors[materialType] = boundaryColor
    }
    
    const boundaryColor = renderCacheRef.current.materialColors[materialType]
    const boundaryWidth = materialType === 'treated' ? 4 : materialType === 'mixed' ? 3 : 2
    
    ctx.strokeStyle = boundaryColor
    ctx.lineWidth = boundaryWidth
    ctx.strokeRect(left, top, roomWidth, roomHeight)
    
    // Simplified absorption indicators for performance
    if (quality > 0.5) {
      ctx.strokeStyle = `${boundaryColor}40` // 25% opacity
      ctx.lineWidth = 1
      
      if (materialType === 'treated') {
        ctx.setLineDash([3, 2])
        for (let i = 0; i < Math.floor(3 * quality); i++) {
          ctx.strokeRect(left + i * 2, top + i * 2, roomWidth - i * 4, roomHeight - i * 4)
        }
      } else if (materialType === 'mixed') {
        ctx.setLineDash([5, 3])
        ctx.strokeRect(left + 3, top + 3, roomWidth - 6, roomHeight - 6)
      } else {
        ctx.setLineDash([8, 8])
        ctx.strokeRect(left + 2, top + 2, roomWidth - 4, roomHeight - 4)
      }
      ctx.setLineDash([])
    }
    
    // Draw person figure
    ctx.fillStyle = 'rgba(59, 130, 246, 0.9)' // Blue color
    ctx.beginPath()
    ctx.arc(centerX, centerY - 6, 5, 0, Math.PI * 2) // head
    ctx.fill()
    ctx.fillRect(centerX - 4, centerY - 1, 8, 12) // body
    
    // Enhanced sound source indicator with intensity visualization
    if ((isPlaying || isRecording) && wavesRef.current.length > 0) {
      const totalEnergy = wavesRef.current.reduce((sum, w) => sum + w.amp, 0)
      const normalizedEnergy = Math.min(1, totalEnergy / 5)
      
      // Scale indicator prominence based on room size - smaller in larger rooms
      const roomSizeScale = Math.max(0.3, 1 - (roomSize / 150))
      const adjustedEnergy = normalizedEnergy * roomSizeScale
      
      // Use material-based color for sound source indicator
      const materialIndicatorColor = renderCacheRef.current.materialColors[materialType]
      const baseColor = materialIndicatorColor || 'rgba(234, 179, 8, 0.8)' // Fallback to yellow
      
      // Extract RGB values and create dynamic color
      const rgbMatch = baseColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
      const [r, g, b] = rgbMatch ? [rgbMatch[1], rgbMatch[2], rgbMatch[3]] : ['234', '179', '8']
      
      // Outer energy ring - more subtle
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${adjustedEnergy * 0.5})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(centerX, centerY, 8 + adjustedEnergy * 6, 0, Math.PI * 2)
      ctx.stroke()
      
      // Inner source ring - more subtle
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${adjustedEnergy * 0.7})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(centerX, centerY, 6, 0, Math.PI * 2)
      ctx.stroke()
    }
    
    // Expanding wave ring visualization
    ctx.globalCompositeOperation = 'source-over'
    
    // Render expanding wave rings with realistic boundaries
    wavesRef.current.forEach(w => {
      const age = (currentTime - w.birthTime) / 1000
      const alpha = Math.min(0.7, w.amp)
      const baseColor = getCachedColor(w.freqIdx, 180)
      
      if (w.order === 0) {
        // Original expanding waves from center
        const radius = age * soundSpeed
        
        // Calculate maximum radius before hitting walls or corners
        const distanceToWalls = [
          w.x - left,     // Distance to left wall
          right - w.x,    // Distance to right wall  
          w.y - top,      // Distance to top wall
          bottom - w.y    // Distance to bottom wall
        ]
        
        // Calculate distances to corners
        const topLeftDist = Math.sqrt((w.x - left) ** 2 + (w.y - top) ** 2)
        const topRightDist = Math.sqrt((w.x - right) ** 2 + (w.y - top) ** 2)
        const bottomLeftDist = Math.sqrt((w.x - left) ** 2 + (w.y - bottom) ** 2)
        const bottomRightDist = Math.sqrt((w.x - right) ** 2 + (w.y - bottom) ** 2)
        
        const minDistanceToWall = Math.min(...distanceToWalls)
        const minDistanceToCorner = Math.min(topLeftDist, topRightDist, bottomLeftDist, bottomRightDist)
        const maxRadius = Math.min(minDistanceToWall, minDistanceToCorner)
        
        // Only draw ring if it's within room boundaries
        if (radius > 1 && radius <= maxRadius && maxRadius > 0) {
          ctx.strokeStyle = baseColor
          ctx.globalAlpha = alpha * (1 - (radius / maxRadius * 0.7)) * 0.9
          ctx.lineWidth = 2
          
          ctx.beginPath()
          ctx.arc(w.x, w.y, radius, 0, Math.PI * 2)
          ctx.stroke()
          
          // Add subtle inner ring
          if (radius > 3) {
            ctx.globalAlpha = alpha * 0.3 * (1 - (radius / maxRadius * 0.7))
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.arc(w.x, w.y, radius - 2, 0, Math.PI * 2)
            ctx.stroke()
          }
        }
        
        // Draw source point for waves that haven't started expanding yet
        if (radius <= 1) {
          ctx.fillStyle = baseColor
          ctx.globalAlpha = alpha * 0.9
          ctx.beginPath()
          ctx.arc(w.x, w.y, 3, 0, Math.PI * 2)
          ctx.fill()
        }
      } else {
        // Reflected waves - show as expanding semicircles/arcs from reflection points
        const reflectedRadius = age * soundSpeed * 0.6 // Slower expansion for reflections (was 0.8)
        
        if (reflectedRadius > 1) {
          ctx.strokeStyle = baseColor
          ctx.globalAlpha = alpha * (1 - Math.min(0.8, reflectedRadius / 100)) // Fade as it expands
          ctx.lineWidth = 2
          
          // Determine which wall this reflection came from based on position
          const isNearLeftWall = Math.abs(w.x - left) < 20
          const isNearRightWall = Math.abs(w.x - right) < 20
          const isNearTopWall = Math.abs(w.y - top) < 20
          const isNearBottomWall = Math.abs(w.y - bottom) < 20
          
          // Draw semicircle or arc based on reflection surface
          ctx.beginPath()
          
          if (isNearLeftWall && !isNearTopWall && !isNearBottomWall) {
            // Left wall - semicircle expanding to the right
            ctx.arc(w.x, w.y, reflectedRadius, -Math.PI/2, Math.PI/2)
          } else if (isNearRightWall && !isNearTopWall && !isNearBottomWall) {
            // Right wall - semicircle expanding to the left
            ctx.arc(w.x, w.y, reflectedRadius, Math.PI/2, 3*Math.PI/2)
          } else if (isNearTopWall && !isNearLeftWall && !isNearRightWall) {
            // Top wall - semicircle expanding downward
            ctx.arc(w.x, w.y, reflectedRadius, 0, Math.PI)
          } else if (isNearBottomWall && !isNearLeftWall && !isNearRightWall) {
            // Bottom wall - semicircle expanding upward
            ctx.arc(w.x, w.y, reflectedRadius, Math.PI, 2*Math.PI)
          } else {
            // Corner reflection - quarter circle or full circle
            if (isNearLeftWall && isNearTopWall) {
              // Top-left corner - quarter circle expanding down-right
              ctx.arc(w.x, w.y, reflectedRadius, 0, Math.PI/2)
            } else if (isNearRightWall && isNearTopWall) {
              // Top-right corner - quarter circle expanding down-left
              ctx.arc(w.x, w.y, reflectedRadius, Math.PI/2, Math.PI)
            } else if (isNearLeftWall && isNearBottomWall) {
              // Bottom-left corner - quarter circle expanding up-right
              ctx.arc(w.x, w.y, reflectedRadius, 3*Math.PI/2, 2*Math.PI)
            } else if (isNearRightWall && isNearBottomWall) {
              // Bottom-right corner - quarter circle expanding up-left
              ctx.arc(w.x, w.y, reflectedRadius, Math.PI, 3*Math.PI/2)
            } else {
              // Default full circle for complex reflections
              ctx.arc(w.x, w.y, reflectedRadius, 0, Math.PI * 2)
            }
          }
          
          ctx.stroke()
          
          // Add subtle inner arc for depth
          if (reflectedRadius > 5) {
            ctx.globalAlpha = alpha * 0.3 * (1 - Math.min(0.8, reflectedRadius / 100))
            ctx.lineWidth = 1
            ctx.beginPath()
            
            if (isNearLeftWall && !isNearTopWall && !isNearBottomWall) {
              ctx.arc(w.x, w.y, reflectedRadius - 3, -Math.PI/2, Math.PI/2)
            } else if (isNearRightWall && !isNearTopWall && !isNearBottomWall) {
              ctx.arc(w.x, w.y, reflectedRadius - 3, Math.PI/2, 3*Math.PI/2)
            } else if (isNearTopWall && !isNearLeftWall && !isNearRightWall) {
              ctx.arc(w.x, w.y, reflectedRadius - 3, 0, Math.PI)
            } else if (isNearBottomWall && !isNearLeftWall && !isNearRightWall) {
              ctx.arc(w.x, w.y, reflectedRadius - 3, Math.PI, 2*Math.PI)
            } else {
              // Corners and complex reflections
              ctx.arc(w.x, w.y, reflectedRadius - 3, 0, Math.PI * 2)
            }
            
            ctx.stroke()
          }
        }
        
        // Draw small reflection point
        ctx.fillStyle = baseColor
        ctx.globalAlpha = alpha * 0.9
        ctx.beginPath()
        ctx.arc(w.x, w.y, 2, 0, Math.PI * 2)
        ctx.fill()
      }
    })
    
    // Reset blending
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    
    // Remove technical info display - keep it clean for education
    
    // Performance monitoring
    const renderTime = performance.now() - startTime
    if (renderTime > 12) { // If rendering takes more than 12ms, reduce quality
      performanceRef.current.adaptiveQuality = Math.max(0.2, performanceRef.current.adaptiveQuality - 0.05)
    }
  }

  // Simplified animation loop for educational clarity
  const animate = (currentTime: DOMHighResTimeStamp) => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    // Calculate delta time
    const dt = Math.min((currentTime - lastTimeRef.current) / 1000, 0.05) // Cap dt for stability
    lastTimeRef.current = currentTime
    
    // Simple physics update
    updatePhysics(dt)
    
    // Render
    render(ctx, currentTime)
    
    // Continue animation
    frameRef.current = requestAnimationFrame(animate)
  }

  // Wave spawning effect - simplified without frequency analysis
  useEffect(() => {
    let interval: NodeJS.Timeout

    if (isPlaying || isRecording) {
      interval = setInterval(() => {
        // Spawn waves with consistent default parameters
        spawnSynchronizedWaves({ dominantFreq: 20, intensity: 50, avgIntensity: 25 })
      }, waveInterval)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isPlaying, isRecording, waveId, waveInterval, soundSpeed, centerX, centerY, roomSize])

  // Start/stop animation loop - always animate for room size changes
  useEffect(() => {
    // Always run animation to show room size changes in real-time
    lastTimeRef.current = performance.now()
    frameRef.current = requestAnimationFrame(animate)

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current)
      }
    }
  }, [roomSize, materialType]) // Re-trigger when room size OR material changes

  // Clear caches when material type changes
  useEffect(() => {
    // Clear material color cache to force regeneration with new material
    renderCacheRef.current.materialColors = {}
    renderCacheRef.current.colorCache.clear()
  }, [materialType])

  // Clear waves when stopped, but keep animation running for room visualization
  useEffect(() => {
    if (!isPlaying && !isRecording) {
      wavesRef.current = [] // Clear waves when stopped
    }
  }, [isPlaying, isRecording])

  // Initialize Web Audio if provided
  useEffect(() => {
    if (audioContext && sourceNode) {
      syncWithWebAudio()
    }
  }, [audioContext, sourceNode, roomSize, materialType]) // Include materialType in dependencies

  return (
    <div className="relative w-full max-w-md aspect-square">
      <canvas 
        ref={canvasRef}
        width={canvasWidth}
        height={canvasHeight}
        className="w-full h-full rounded-2xl shadow-2xl bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900"
      />
      

      
      {/* Educational Room Info */}
      <div className="absolute top-4 left-4 bg-black/80 text-white px-3 py-2 rounded-lg text-sm backdrop-blur-sm">
        <div className="font-semibold">
          {roomSize < 15 ? 'Closet' : 
           roomSize < 30 ? 'Small Room' : 
           roomSize < 50 ? 'Living Room' : 
           roomSize < 70 ? 'Large Room' : 
           roomSize < 85 ? 'Concert Hall' : 'Cathedral'}
        </div>
        <div className="text-xs opacity-75">Size: {roomSize}%</div>
        <div className="text-xs opacity-75 mt-1">
          Material: {materialType === 'treated' ? 'Soft (Carpet/Curtains)' : 
                    materialType === 'mixed' ? 'Mixed (Typical Room)' : 
                    'Hard (Concrete/Tile)'}
        </div>
      </div>
    </div>
  )
}
