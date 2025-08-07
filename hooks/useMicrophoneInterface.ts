'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useMicSim } from './useMicSim'

export function useMicrophoneInterface(
  microphoneType: 'cardioid' | 'omnidirectional' | 'figure8',
  soundDirection: number
) {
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

  // Initialize microphone simulation
  const micSim = useMicSim(audioContextRef.current, microphoneType, soundDirection)

  // Ensure mic simulation is initialized when audio context becomes available
  useEffect(() => {
    if (audioContextRef.current && micSim && !micSim.isInitialized) {
      console.log('⏳ Audio context ready, waiting for microphone simulation...')
    } else if (audioContextRef.current && micSim && micSim.isInitialized) {
      console.log('✅ Microphone simulation initialized successfully')
    }
  }, [audioContextRef.current, micSim?.isInitialized])

  const loadDefaultAudio = useCallback(async () => {
    if (defaultAudioBufferRef.current || !audioContextRef.current) return

    try {
      const response = await fetch('/through_my_eyes.mp3')
      const arrayBuffer = await response.arrayBuffer()
      const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer)
      defaultAudioBufferRef.current = audioBuffer
    } catch (error) {
      console.error('Error loading default audio file:', error)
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
      analyserRef.current.fftSize = 512
      analyserRef.current.smoothingTimeConstant = 0.3
      analyserRef.current.minDecibels = -90
      analyserRef.current.maxDecibels = -10
      
      // Generate impulse response based on room size
      updateReverbEffect(roomSize)
      
      // Load default audio
      await loadDefaultAudio()
      
      console.log('Audio context initialized')
      
      // Force immediate microphone simulation initialization and verify
      if (micSim && micSim.forceInitialize) {
        console.log('🔧 Force-initializing microphone simulation...')
        micSim.forceInitialize(audioContextRef.current)
        
        // Verify it actually worked
        if (micSim.isInitialized) {
          console.log('✅ Microphone simulation force-initialized successfully')
        } else {
          console.error('❌ Force initialization failed - mic sim still not ready')
        }
      }
    }
  }, [loadDefaultAudio, roomSize])

  // Generate impulse response for reverb effect
  const updateReverbEffect = useCallback((size: number) => {
    if (!audioContextRef.current || !convolverRef.current) return
    
    const sampleRate = audioContextRef.current.sampleRate
    const length = Math.floor(sampleRate * (size / 100) * 2) // 0-2 seconds based on room size
    const impulse = audioContextRef.current.createBuffer(2, length, sampleRate)
    
    for (let channel = 0; channel < 2; channel++) {
      const channelData = impulse.getChannelData(channel)
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - (i / length), 2)
        channelData[i] = (Math.random() * 2 - 1) * decay * 0.3
      }
    }
    
    convolverRef.current.buffer = impulse
  }, [])

  // Enhanced frequency analysis update loop
  useEffect(() => {
    let animationFrame: number
    
    const updateFrequencyData = () => {
      if (analyserRef.current && (isPlaying || isRecording)) {
        const bufferLength = analyserRef.current.frequencyBinCount
        const dataArray = new Uint8Array(bufferLength)
        analyserRef.current.getByteFrequencyData(dataArray)
        
        const hasData = dataArray.some(value => value > 0)
        if (hasData) {
          setFrequencyData(dataArray)
        }
      } else {
        setFrequencyData(new Uint8Array(128))
      }
      
      animationFrame = requestAnimationFrame(updateFrequencyData)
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

    console.log('🎵 Starting default sound playback')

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
      highPassFilter.frequency.setValueAtTime(80, audioContextRef.current.currentTime)
      highPassFilter.Q.setValueAtTime(0.7, audioContextRef.current.currentTime)
      
      // Configure compressor
      compressor.threshold.setValueAtTime(-24, audioContextRef.current.currentTime)
      compressor.knee.setValueAtTime(30, audioContextRef.current.currentTime)
      compressor.ratio.setValueAtTime(3, audioContextRef.current.currentTime)
      compressor.attack.setValueAtTime(0.003, audioContextRef.current.currentTime)
      compressor.release.setValueAtTime(0.25, audioContextRef.current.currentTime)
      
      mainGain.gain.value = 2.0
      dryGain.gain.value = 0.7
      
      // Connect source through processing chain
      source.connect(highPassFilter)
      highPassFilter.connect(compressor)
      compressor.connect(mainGain)
      
      // Connect to analyser FIRST
      mainGain.connect(analyserRef.current)
      
      // Try to connect through microphone simulation, with graceful fallback
      if (micSim && micSim.connectSource) {
        try {
          console.log('🎵 Attempting to connect default audio through microphone simulation')
          const micOutput = micSim.connectSource(mainGain)
          if (micOutput) {
            micOutput.connect(audioContextRef.current.destination)
            console.log('✅ Successfully connected through microphone simulation')
          } else {
            throw new Error('Mic simulation connectSource returned null')
          }
        } catch (error) {
          console.warn('⚠️ Microphone simulation not ready, using direct connection:', error)
          // Fallback to direct connection
          mainGain.connect(dryGain)
          dryGain.connect(audioContextRef.current.destination)
          mainGain.connect(convolverRef.current!)
          convolverRef.current!.connect(audioContextRef.current.destination)
        }
      } else {
        console.log('⚠️ Microphone simulation not available, using direct connection')
        // Direct connection
        mainGain.connect(dryGain)
        dryGain.connect(audioContextRef.current.destination)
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
    console.log('Using synthetic fallback sound')
    const createOscillator = (freq: number, type: OscillatorType, startTime: number, duration: number) => {
      const osc = audioContextRef.current!.createOscillator()
      const gain = audioContextRef.current!.createGain()
      
      osc.type = type
      osc.frequency.setValueAtTime(freq, startTime)
      
      gain.gain.setValueAtTime(0, startTime)
      gain.gain.linearRampToValueAtTime(0.1, startTime + 0.1)
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration)
      
      osc.connect(gain)
      return { osc, gain }
    }
    
    const mixer = audioContextRef.current.createGain()
    mixer.gain.value = 0.3
    
    const oscillators = [
      createOscillator(220, 'sine', audioContextRef.current.currentTime, 3.5),
      createOscillator(330, 'triangle', audioContextRef.current.currentTime + 0.2, 3.3),
      createOscillator(440, 'square', audioContextRef.current.currentTime + 0.4, 3.1),
      createOscillator(660, 'sawtooth', audioContextRef.current.currentTime + 0.4, 3.1),
      createOscillator(880, 'sine', audioContextRef.current.currentTime + 0.6, 2.9),
    ]
    
    oscillators.forEach(({ osc, gain }) => {
      gain.connect(mixer)
      osc.start()
      osc.stop(audioContextRef.current!.currentTime + 3.5)
    })
    
    const mainGain = audioContextRef.current.createGain()
    const dryGain = audioContextRef.current.createGain()
    
    mainGain.gain.value = 1.0
    dryGain.gain.value = 0.3
    
    // Connect mixer to main processing
    mixer.connect(mainGain)
    
    // Connect to analyser BEFORE any other processing
    mainGain.connect(analyserRef.current)
    
    // Connect with microphone simulation if ready, otherwise direct connection
    if (micSim && micSim.isInitialized) {
      console.log('🎵 Connecting synthetic audio through microphone simulation')
      const micOutput = micSim.connectSource(mainGain)
      if (micOutput) {
        micOutput.connect(audioContextRef.current.destination)
      }
    } else {
      console.log('⚠️ Using direct connection for synthetic audio (mic sim not ready)')
      // Dry path
      mainGain.connect(dryGain)
      dryGain.connect(audioContextRef.current.destination)
      
      // Wet path (reverb)
      mainGain.connect(convolverRef.current!)
      convolverRef.current!.connect(audioContextRef.current.destination)
    }
    
    setIsPlaying(true)
    setTimeout(() => setIsPlaying(false), 3500)
  }, [initializeAudioContext, micSim])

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
  }, [initializeAudioContext, micSim])

  const playUploadedSound = useCallback(async () => {
    if (!uploadedBufferRef.current || !audioContextRef.current || !analyserRef.current) return

    // CRITICAL: Force microphone simulation to initialize NOW if it hasn't already
    if (!micSim || !micSim.isInitialized) {
      console.log('🔧 Forcing microphone simulation initialization for uploaded audio...')
      
      // Give it a chance to initialize with the current context
      let attempts = 0
      while ((!micSim || !micSim.isInitialized) && attempts < 30) {
        await new Promise(resolve => setTimeout(resolve, 100)) // Wait 100ms each time
        attempts++
        console.log(`🔧 Initialization attempt ${attempts}/30 for uploaded audio`)
      }
      
      if (!micSim || !micSim.isInitialized) {
        console.error('❌ CRITICAL: Microphone simulation failed to initialize for uploaded audio!')
        return // Don't play audio if mic sim isn't ready
      }
    }
    
    console.log('✅ Microphone simulation confirmed ready for uploaded audio, proceeding')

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
    
    // Try to connect through microphone simulation, with graceful fallback
    if (micSim && micSim.connectSource) {
      try {
        console.log('🎵 Attempting to connect uploaded audio through microphone simulation')
        const micOutput = micSim.connectSource(mainGain)
        if (micOutput) {
          micOutput.connect(audioContextRef.current.destination)
          console.log('✅ Successfully connected uploaded audio through microphone simulation')
        } else {
          throw new Error('Mic simulation connectSource returned null for uploaded audio')
        }
      } catch (error) {
        console.warn('⚠️ Microphone simulation not ready for uploaded audio, using direct connection:', error)
        // Fallback to direct connection
        mainGain.connect(dryGain)
        dryGain.connect(audioContextRef.current.destination)
        mainGain.connect(convolverRef.current!)
        convolverRef.current!.connect(audioContextRef.current.destination)
      }
    } else {
      console.log('⚠️ Microphone simulation not available for uploaded audio, using direct connection')
      // Direct connection
      mainGain.connect(dryGain)
      dryGain.connect(audioContextRef.current.destination)
      mainGain.connect(convolverRef.current!)
      convolverRef.current!.connect(audioContextRef.current.destination)
    }
    
    source.start()
    setIsPlaying(true)
    
    source.onended = () => {
      setIsPlaying(false)
      sourceNodeRef.current = null
    }
  }, [micSim])

  const startMicrophone = useCallback(async () => {
    await initializeAudioContext()
    if (!audioContextRef.current || !analyserRef.current) return

    // Wait for microphone simulation to be ready - this is critical!
    let waitTime = 0
    const maxWaitTime = 1000 // 1 second max wait
    const checkInterval = 50 // Check every 50ms
    
    while ((!micSim || !micSim.isInitialized) && waitTime < maxWaitTime) {
      console.log(`⏳ Waiting for microphone simulation for microphone input... ${waitTime}ms`)
      await new Promise(resolve => setTimeout(resolve, checkInterval))
      waitTime += checkInterval
    }
    
    if (!micSim || !micSim.isInitialized) {
      console.warn('⚠️ Microphone simulation still not ready for microphone input after waiting, proceeding without it')
    } else {
      console.log('✅ Microphone simulation ready for microphone input, proceeding')
    }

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
      inputGain.gain.value = 1.2
      dryGain.gain.value = 0.5 - (roomVolume * 0.2)
      wetGain.gain.value = 0.5 + (roomVolume * 0.4)
      
      // Connect microphone to input processing
      source.connect(inputGain)
      
      // Connect to analyser IMMEDIATELY after input gain
      inputGain.connect(analyserRef.current)
      
      // Connect with microphone simulation if ready, otherwise direct connection
      if (micSim && micSim.isInitialized) {
        console.log('🎵 Connecting microphone input through microphone simulation')
        const micOutput = micSim.connectSource(inputGain)
        if (micOutput) {
          micOutput.connect(audioContextRef.current.destination)
        }
      } else {
        console.log('⚠️ Using direct connection for microphone input (mic sim not ready)')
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
  }, [initializeAudioContext, roomSize, micSim])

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
    setFrequencyData(new Uint8Array(128))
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
    micSim,
    setAudioSource,
    handleRoomSizeChange,
    handleFileUpload,
    playSound
  }
}
