'use client'

import { useState, useRef, useCallback, useEffect } from 'react'

export function useAudioProcessor(micSim?: {
  connectSource: (source: AudioNode) => AudioNode | null
  disconnectSource: () => void
  getOutputNode: () => AudioNode | null
  isInitialized: boolean
}) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [roomSize, setRoomSize] = useState(50)
  const [audioSource, setAudioSource] = useState<'default' | 'upload' | 'microphone'>('default')
  const [isRecording, setIsRecording] = useState(false)
  const [frequencyData, setFrequencyData] = useState<Uint8Array>(new Uint8Array(128))
  
  const audioContextRef = useRef<AudioContext | null>(null)
  const sourceNodeRef = useRef<AudioBufferSourceNode | MediaStreamAudioSourceNode | null>(null)
  const convolverRef = useRef<ConvolverNode | null>(null)
  const gainNodeRef = useRef<GainNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const uploadedBufferRef = useRef<AudioBuffer | null>(null)
  const defaultAudioBufferRef = useRef<AudioBuffer | null>(null)

  const loadDefaultAudio = useCallback(async () => {
    if (defaultAudioBufferRef.current || !audioContextRef.current) return

    try {
      const response = await fetch('/through_my_eyes.mp3')
      const arrayBuffer = await response.arrayBuffer()
      const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer)
      defaultAudioBufferRef.current = audioBuffer
    } catch (error) {
      console.error('Error loading default audio file:', error)
      // Fallback to synthetic sound if file loading fails
    }
  }, [])

  const initializeAudioContext = useCallback(async () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
      
      // Create audio processing nodes
      convolverRef.current = audioContextRef.current.createConvolver()
      gainNodeRef.current = audioContextRef.current.createGain()
      analyserRef.current = audioContextRef.current.createAnalyser()
      
      // Configure analyser for better frequency visualization
      analyserRef.current.fftSize = 512 // Increased for better resolution
      analyserRef.current.smoothingTimeConstant = 0.3 // Less smoothing for more responsive display
      analyserRef.current.minDecibels = -90
      analyserRef.current.maxDecibels = -10
      
      // Generate impulse response based on room size
      updateReverbEffect(roomSize)
      
      // Load default audio file
      await loadDefaultAudio()
    }
  }, [roomSize, loadDefaultAudio])

  const generateImpulseResponse = useCallback((roomSize: number, audioContext: AudioContext) => {
    const roomVolume = Math.pow(roomSize / 100, 1.2)
    const reverbTime = 0.5 + (roomVolume * 5)
    const earlyReflectionDelay = 0.02 + (roomVolume * 0.08)
    const diffusion = 0.4 + (roomVolume * 0.5)
    
    const length = Math.floor(audioContext.sampleRate * reverbTime)
    const impulse = audioContext.createBuffer(2, length, audioContext.sampleRate)
    
    for (let channel = 0; channel < 2; channel++) {
      const channelData = impulse.getChannelData(channel)
      
      const earlyReflectionSamples = Math.floor(audioContext.sampleRate * earlyReflectionDelay)
      for (let i = 0; i < earlyReflectionSamples && i < length; i++) {
        const time = i / audioContext.sampleRate
        const earlyDecay = Math.exp(-time * 2)
        const reflection = Math.random() * 2 - 1
        channelData[i] = reflection * earlyDecay * 0.5
      }
      
      for (let i = earlyReflectionSamples; i < length; i++) {
        const time = i / audioContext.sampleRate
        const decay = Math.exp(-4.5 * time / reverbTime)
        const modulation = 1 + 0.15 * Math.sin(2 * Math.PI * time * 0.3)
        const hfDamping = Math.exp(-time * (roomVolume * 1.5 + 0.5))
        
        let sample = (Math.random() * 2 - 1) * decay * modulation * hfDamping
        
        if (Math.random() < diffusion) {
          sample *= 0.8 + Math.random() * 0.4
        }
        
        channelData[i] = sample * 0.6
      }
      
      if (channel === 1) {
        const delaySamples = Math.floor(audioContext.sampleRate * 0.002)
        for (let i = length - 1; i >= delaySamples; i--) {
          channelData[i] = channelData[i - delaySamples] * 0.9
        }
      }
    }
    
    return impulse
  }, [])

  const updateReverbEffect = useCallback((newRoomSize: number) => {
    if (audioContextRef.current && convolverRef.current && gainNodeRef.current) {
      const impulseResponse = generateImpulseResponse(newRoomSize, audioContextRef.current)
      convolverRef.current.buffer = impulseResponse
      
      const wetLevel = Math.min(0.9, 0.3 + (newRoomSize / 100) * 0.6)
      gainNodeRef.current.gain.value = wetLevel
    }
  }, [generateImpulseResponse])

  // Enhanced frequency analysis update loop
  useEffect(() => {
    let animationFrame: number
    
    const updateFrequencyData = () => {
      if (analyserRef.current && (isPlaying || isRecording)) {
        const bufferLength = analyserRef.current.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)
        analyserRef.current.getByteFrequencyData(dataArray)
        
        // Only update if we have actual frequency data (not all zeros)
        const hasData = dataArray.some(value => value > 0)
        if (hasData) {
          setFrequencyData(dataArray)
        }
      } else {
        // Clear frequency data when not playing
        setFrequencyData(new Uint8Array(128))
      }
      
      if (isPlaying || isRecording) {
        animationFrame = requestAnimationFrame(updateFrequencyData)
      }
    }
    
    if (isPlaying || isRecording) {
      updateFrequencyData()
    }
    
    return () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame)
      }
    }
  }, [isPlaying, isRecording])

  const playDefaultSound = useCallback(async () => {
    await initializeAudioContext()
    if (!audioContextRef.current || !analyserRef.current) return

    // Stop any existing playback
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect()
      } catch (e) {
        // Node might already be disconnected
      }
    }

    // Try to use the loaded audio file first
    if (defaultAudioBufferRef.current) {
      const source = audioContextRef.current.createBufferSource()
      source.buffer = defaultAudioBufferRef.current
      sourceNodeRef.current = source
      
      const mainGain = audioContextRef.current.createGain()
      const dryGain = audioContextRef.current.createGain()
      const highPassFilter = audioContextRef.current.createBiquadFilter()
      const compressor = audioContextRef.current.createDynamicsCompressor()
      
      // Configure high-pass filter to reduce static and low-frequency noise
      highPassFilter.type = 'highpass'
      highPassFilter.frequency.setValueAtTime(80, audioContextRef.current.currentTime) // Cut frequencies below 80Hz
      highPassFilter.Q.setValueAtTime(0.7, audioContextRef.current.currentTime)
      
      // Configure compressor to smooth out dynamics and reduce noise perception
      compressor.threshold.setValueAtTime(-24, audioContextRef.current.currentTime)
      compressor.knee.setValueAtTime(30, audioContextRef.current.currentTime)
      compressor.ratio.setValueAtTime(3, audioContextRef.current.currentTime)
      compressor.attack.setValueAtTime(0.003, audioContextRef.current.currentTime)
      compressor.release.setValueAtTime(0.25, audioContextRef.current.currentTime)
      
      // Increased volume and better balance
      mainGain.gain.value = 2.0  // Increased from 1.0
      dryGain.gain.value = 0.7   // Increased from 0.4
      
      // Connect source through processing chain: source -> highpass -> compressor -> mainGain
      source.connect(highPassFilter)
      highPassFilter.connect(compressor)
      compressor.connect(mainGain)
      
      // Connect to analyser FIRST
      mainGain.connect(analyserRef.current)
      
      // If microphone simulation is provided, use it; otherwise use direct connection
      if (micSim && micSim.isInitialized) {
        const micOutput = micSim.connectSource(mainGain)
        if (micOutput) {
          micOutput.connect(audioContextRef.current.destination)
        }
      } else {
        // Dry path
        mainGain.connect(dryGain)
        dryGain.connect(audioContextRef.current.destination)
        
        // Wet path
        mainGain.connect(convolverRef.current!)
        convolverRef.current!.connect(audioContextRef.current.destination)
      }
      
      source.start()
      setIsPlaying(true)
      
      source.onended = () => {
        setIsPlaying(false)
        sourceNodeRef.current = null
      }
      return
    }

    // Fallback to synthetic sound if file is not available
    // Create a more dynamic sound with changing frequencies
    const createOscillator = (freq: number, type: OscillatorType, startTime: number, duration: number) => {
      const osc = audioContextRef.current!.createOscillator()
      const gain = audioContextRef.current!.createGain()
      
      osc.frequency.setValueAtTime(freq, startTime)
      osc.type = type
      
      // Add frequency modulation for more interesting spectrum
      osc.frequency.linearRampToValueAtTime(freq * 1.2, startTime + duration * 0.3)
      osc.frequency.linearRampToValueAtTime(freq * 0.8, startTime + duration * 0.7)
      osc.frequency.linearRampToValueAtTime(freq, startTime + duration)
      
      gain.gain.setValueAtTime(0, startTime)
      gain.gain.linearRampToValueAtTime(0.15, startTime + 0.05)
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration)
      
      osc.connect(gain)
      return { osc, gain }
    }

    const mixer = audioContextRef.current.createGain()
    mixer.gain.value = 0.8
    
    // Create multiple oscillators with different frequencies for rich spectrum
    const oscillators = [
      createOscillator(220, 'sine', audioContextRef.current.currentTime, 3.5),      // A3
      createOscillator(440, 'triangle', audioContextRef.current.currentTime + 0.2, 3.3), // A4
      createOscillator(660, 'sawtooth', audioContextRef.current.currentTime + 0.4, 3.1), // E5
      createOscillator(880, 'sine', audioContextRef.current.currentTime + 0.6, 2.9),     // A5
    ]
    
    oscillators.forEach(({ osc, gain }) => {
      gain.connect(mixer)
      osc.start()
      osc.stop(audioContextRef.current!.currentTime + 3.5)
    })
    
    // Create main processing chain with analyser properly connected
    const mainGain = audioContextRef.current.createGain()
    const dryGain = audioContextRef.current.createGain()
    
    mainGain.gain.value = 1.0
    dryGain.gain.value = 0.3
    
    // Connect mixer to main processing
    mixer.connect(mainGain)
    
    // Connect to analyser BEFORE any other processing
    mainGain.connect(analyserRef.current)
    
    // Dry path
    mainGain.connect(dryGain)
    dryGain.connect(audioContextRef.current.destination)
    
    // Wet path (reverb)
    mainGain.connect(convolverRef.current!)
    convolverRef.current!.connect(audioContextRef.current.destination)
    
    setIsPlaying(true)
    setTimeout(() => setIsPlaying(false), 3500)
  }, [initializeAudioContext])

  const handleFileUpload = useCallback(async (file: File) => {
    await initializeAudioContext()
    if (!audioContextRef.current) return

    const arrayBuffer = await file.arrayBuffer()
    try {
      const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer)
      uploadedBufferRef.current = audioBuffer
      setAudioSource('upload')
    } catch (error) {
      console.error('Error decoding audio file:', error)
    }
  }, [initializeAudioContext])

  const playUploadedSound = useCallback(async () => {
    if (!uploadedBufferRef.current || !audioContextRef.current || !analyserRef.current) return

    // Stop any existing playback
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect()
      } catch (e) {
        // Node might already be disconnected
      }
    }

    const source = audioContextRef.current.createBufferSource()
    source.buffer = uploadedBufferRef.current
    sourceNodeRef.current = source
    
    const mainGain = audioContextRef.current.createGain()
    const dryGain = audioContextRef.current.createGain()
    
    mainGain.gain.value = 1.0
    dryGain.gain.value = 0.4
    
    // Connect source to main processing
    source.connect(mainGain)
    
    // Connect to analyser FIRST
    mainGain.connect(analyserRef.current)
    
    // If microphone simulation is provided, use it; otherwise use direct connection
    if (micSim && micSim.isInitialized) {
      const micOutput = micSim.connectSource(mainGain)
      if (micOutput) {
        micOutput.connect(audioContextRef.current.destination)
      }
    } else {
      // Dry path
      mainGain.connect(dryGain)
      dryGain.connect(audioContextRef.current.destination)
      
      // Wet path
      mainGain.connect(convolverRef.current!)
      convolverRef.current!.connect(audioContextRef.current.destination)
    }
    
    source.start()
    setIsPlaying(true)
    
    source.onended = () => {
      setIsPlaying(false)
      sourceNodeRef.current = null
    }
  }, [])

  const startMicrophone = useCallback(async () => {
    await initializeAudioContext()
    if (!audioContextRef.current || !analyserRef.current) return

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 44100
        }
      })
      mediaStreamRef.current = stream
      
      const source = audioContextRef.current.createMediaStreamSource(stream)
      sourceNodeRef.current = source
      
      const inputGain = audioContextRef.current.createGain()
      const dryGain = audioContextRef.current.createGain()
      const wetGain = audioContextRef.current.createGain()
      
      const roomVolume = roomSize / 100
      inputGain.gain.value = 1.2 // Increased input gain for better frequency detection
      dryGain.gain.value = 0.5 - (roomVolume * 0.2)
      wetGain.gain.value = 0.5 + (roomVolume * 0.4)
      
      // Connect microphone to input processing
      source.connect(inputGain)
      
      // Connect to analyser IMMEDIATELY after input gain
      inputGain.connect(analyserRef.current)
      
      // If microphone simulation is provided, use it; otherwise use direct connection
      if (micSim && micSim.isInitialized) {
        const micOutput = micSim.connectSource(inputGain)
        if (micOutput) {
          micOutput.connect(audioContextRef.current.destination)
        }
      } else {
        // Dry path
        inputGain.connect(dryGain)
        dryGain.connect(audioContextRef.current.destination)
        
        // Wet path (reverb)
        inputGain.connect(convolverRef.current!)
        convolverRef.current!.connect(wetGain)
        wetGain.connect(audioContextRef.current.destination)
      }
      
      setIsRecording(true)
      setAudioSource('microphone')
    } catch (error) {
      console.error('Error accessing microphone:', error)
    }
  }, [initializeAudioContext, roomSize])

  const stopMicrophone = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop())
      mediaStreamRef.current = null
    }
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect()
      sourceNodeRef.current = null
    }
    setIsRecording(false)
    setFrequencyData(new Uint8Array(128)) // Clear frequency data
  }, [])

  const handleRoomSizeChange = useCallback((newSize: number) => {
    setRoomSize(newSize)
    updateReverbEffect(newSize)
  }, [updateReverbEffect])

  const playSound = useCallback(() => {
    switch (audioSource) {
      case 'default':
        playDefaultSound()
        break
      case 'upload':
        playUploadedSound()
        break
      case 'microphone':
        if (!isRecording) {
          startMicrophone()
        } else {
          stopMicrophone()
        }
        break
    }
  }, [audioSource, playDefaultSound, playUploadedSound, startMicrophone, stopMicrophone, isRecording])

  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop())
      }
      if (audioContextRef.current) {
        audioContextRef.current.close()
      }
    }
  }, [])

  return {
    roomSize,
    audioSource,
    isPlaying,
    isRecording,
    frequencyData,
    audioContext: audioContextRef.current,
    sourceNode: sourceNodeRef.current,
    setAudioSource,
    handleRoomSizeChange,
    handleFileUpload,
    playSound
  }
}
