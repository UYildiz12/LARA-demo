'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useMicSim } from './useMicSim'

export function useMicrophoneAudioProcessor() {
  const [isPlaying, setIsPlaying] = useState(false)
  const [audioSource, setAudioSource] = useState<'default' | 'upload' | 'microphone'>('default')
  const [isRecording, setIsRecording] = useState(false)
  const [frequencyData, setFrequencyData] = useState<Uint8Array>(new Uint8Array(128))
  
  const audioContextRef = useRef<AudioContext | null>(null)
  const sourceNodeRef = useRef<AudioBufferSourceNode | MediaStreamAudioSourceNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const uploadedBufferRef = useRef<AudioBuffer | null>(null)
  const defaultAudioBufferRef = useRef<AudioBuffer | null>(null)
  const outputGainRef = useRef<GainNode | null>(null)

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
      analyserRef.current = audioContextRef.current.createAnalyser()
      outputGainRef.current = audioContextRef.current.createGain()
      
      // Configure analyser for better frequency visualization
      analyserRef.current.fftSize = 512
      analyserRef.current.smoothingTimeConstant = 0.3
      analyserRef.current.minDecibels = -90
      analyserRef.current.maxDecibels = -10
      
      // Output gain for final volume control
      outputGainRef.current.gain.value = 0.8
      outputGainRef.current.connect(audioContextRef.current.destination)
      
      // Load default audio file
      await loadDefaultAudio()
    }
  }, [loadDefaultAudio])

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

  const createAudioSource = useCallback(async (type: 'default' | 'upload') => {
    await initializeAudioContext()
    if (!audioContextRef.current || !analyserRef.current) return null

    // Stop any existing playback
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect()
      } catch (e) {
        // Node might already be disconnected
      }
    }

    let source: AudioBufferSourceNode | null = null

    if (type === 'default' && defaultAudioBufferRef.current) {
      source = audioContextRef.current.createBufferSource()
      source.buffer = defaultAudioBufferRef.current
    } else if (type === 'upload' && uploadedBufferRef.current) {
      source = audioContextRef.current.createBufferSource()
      source.buffer = uploadedBufferRef.current
    }

    if (source) {
      sourceNodeRef.current = source
      
      // Connect to analyser for frequency data
      source.connect(analyserRef.current)
      
      source.onended = () => {
        setIsPlaying(false)
        sourceNodeRef.current = null
      }
    }

    return source
  }, [initializeAudioContext])

  const createMicrophoneSource = useCallback(async () => {
    await initializeAudioContext()
    if (!audioContextRef.current || !analyserRef.current) return null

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
      
      // Connect to analyser for frequency data
      source.connect(analyserRef.current)
      
      return source
    } catch (error) {
      console.error('Error accessing microphone:', error)
      return null
    }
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

  const playSound = useCallback(async () => {
    if (audioSource === 'microphone') {
      if (!isRecording) {
        const source = await createMicrophoneSource()
        if (source) {
          setIsRecording(true)
          setAudioSource('microphone')
        }
      } else {
        stopMicrophone()
      }
    } else {
      const source = await createAudioSource(audioSource)
      if (source) {
        source.start()
        setIsPlaying(true)
      }
    }
  }, [audioSource, isRecording, createAudioSource, createMicrophoneSource])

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
    audioSource,
    isPlaying,
    isRecording,
    frequencyData,
    audioContext: audioContextRef.current,
    sourceNode: sourceNodeRef.current,
    outputGain: outputGainRef.current,
    setAudioSource,
    handleFileUpload,
    playSound,
    stopMicrophone,
    createAudioSource,
    createMicrophoneSource
  }
}
