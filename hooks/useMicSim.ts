'use client'

import { useEffect, useRef, useCallback } from 'react'

export function useMicSim(
  ctx: AudioContext | null,
  pattern: 'omnidirectional' | 'cardioid' | 'figure8',
  angleDeg: number
) {
  const lfRef = useRef<BiquadFilterNode | null>(null)
  const midRef = useRef<BiquadFilterNode | null>(null)
  const hfRef = useRef<BiquadFilterNode | null>(null)
  const gainRef = useRef<GainNode | null>(null)
  const isInitializedRef = useRef(false)
  const connectedSourceRef = useRef<AudioNode | null>(null)

  // Initialize filters, optionally accepting a context override to ensure we always
  // use the *latest* AudioContext (helps when the context is created after this
  // hook has already run).
  const initializeFilters = useCallback((overrideCtx?: AudioContext | null) => {
    const audioCtx = overrideCtx ?? ctx

    if (!audioCtx) {
      console.warn('⚠️ Cannot initialize mic sim: no audio context')
      return
    }

    if (isInitializedRef.current) {
      console.log('ℹ️ Mic sim already initialized, skipping')
      return
    }

    try {
      console.log('🔧 Initializing microphone simulation filters...')

      // Clean up previous nodes if they exist
      if (lfRef.current) lfRef.current.disconnect()
      if (midRef.current) midRef.current.disconnect()
      if (hfRef.current) hfRef.current.disconnect()
      if (gainRef.current) gainRef.current.disconnect()

      lfRef.current = audioCtx.createBiquadFilter()
      midRef.current = audioCtx.createBiquadFilter()
      hfRef.current = audioCtx.createBiquadFilter()
      gainRef.current = audioCtx.createGain()

      // Configure filter types and frequencies
      lfRef.current.type = 'lowshelf'
      lfRef.current.frequency.value = 150

      midRef.current.type = 'peaking'
      midRef.current.frequency.value = 2000
      midRef.current.Q.value = 1

      hfRef.current.type = 'highshelf'
      hfRef.current.frequency.value = 6000

      // Chain the filters: input → lf → mid → hf → gain → output
      lfRef.current
        .connect(midRef.current)
        .connect(hfRef.current)
        .connect(gainRef.current)

      isInitializedRef.current = true
      console.log('✅ Microphone simulation filters initialized successfully')
    } catch (error) {
      console.error('❌ Error initializing microphone simulation:', error)
      isInitializedRef.current = false
    }
  }, [ctx])

  // Create audio nodes immediately when context becomes available
  useEffect(() => {
    if (!ctx || isInitializedRef.current) return
    // Initialize using the latest context value
    initializeFilters(ctx)
  }, [ctx, initializeFilters])

  // Update coefficients whenever angle or pattern changes
  useEffect(() => {
    if (!lfRef.current || !midRef.current || !hfRef.current || !gainRef.current) {
      return
    }

    try {
      const θ = (angleDeg * Math.PI) / 180

      // Calculate linear gain based on polar pattern
      let g: number
      switch (pattern) {
        case 'omnidirectional':
          g = 1
          break
        case 'cardioid':
          g = 0.5 * (1 + Math.cos(θ))
          break
        case 'figure8':
          g = Math.abs(Math.cos(θ))
          break
        default:
          g = 1
      }

      // Calculate filter gains based on pattern and angle
      const lfGain = pattern === 'omnidirectional' ? 0 :
        (pattern === 'cardioid' ? 6 : 10) * (1 - g)

      const midGain = pattern === 'omnidirectional' ? 0 :
        (pattern === 'cardioid' ? -4 : -6) * (1 - g)

      const hfGain = pattern === 'omnidirectional' ? 0 :
        (pattern === 'cardioid' ? -6 : -8) * (1 - g)

      // Apply changes smoothly to avoid zipper noise
      const currentTime = ctx.currentTime
      const transitionTime = 0.02 // 20ms transition

      lfRef.current.gain.setTargetAtTime(lfGain, currentTime, transitionTime)
      midRef.current.gain.setTargetAtTime(midGain, currentTime, transitionTime)
      hfRef.current.gain.setTargetAtTime(hfGain, currentTime, transitionTime)
      gainRef.current.gain.setTargetAtTime(g, currentTime, transitionTime)

      console.log(`Mic sim update: angle=${angleDeg}°, pattern=${pattern}, g=${g.toFixed(3)}, LF=${lfGain.toFixed(1)}dB, Mid=${midGain.toFixed(1)}dB, HF=${hfGain.toFixed(1)}dB`)
    } catch (error) {
      console.error('Error updating microphone simulation parameters:', error)
    }
  }, [ctx, pattern, angleDeg])

  // Function to connect a source to the microphone simulation chain
  const connectSource = useCallback((source: AudioNode) => {
    if (!lfRef.current) {
      console.warn('Microphone simulation not initialized, cannot connect source')
      return null
    }

    try {
      // Disconnect previous source if exists
      if (connectedSourceRef.current) {
        connectedSourceRef.current.disconnect(lfRef.current)
      }

      connectedSourceRef.current = source
      
      // Connect source to the filter chain
      source.connect(lfRef.current)

      console.log('Source connected to microphone simulation')
      return gainRef.current // Return the output node
    } catch (error) {
      console.error('Error connecting source to microphone simulation:', error)
      return null
    }
  }, [ctx])

  // Function to disconnect the current source
  const disconnectSource = useCallback(() => {
    if (connectedSourceRef.current && lfRef.current) {
      try {
        connectedSourceRef.current.disconnect(lfRef.current)
        connectedSourceRef.current = null
        console.log('Source disconnected from microphone simulation')
      } catch (error) {
        console.error('Error disconnecting source from microphone simulation:', error)
      }
    }
  }, [])

  // Function to get the output node for further processing
  const getOutputNode = useCallback(() => {
    return gainRef.current
  }, [])

  // Function to get the input node
  const getInputNode = useCallback(() => {
    return lfRef.current
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnectSource()
      if (lfRef.current) lfRef.current.disconnect()
      if (midRef.current) midRef.current.disconnect()
      if (hfRef.current) hfRef.current.disconnect()
      if (gainRef.current) gainRef.current.disconnect()
    }
  }, [disconnectSource])

  const getIsInitialized = useCallback(() => {
    return isInitializedRef.current
  }, [])

  return {
    connectSource,
    disconnectSource,
    getOutputNode,
    getInputNode,
    get isInitialized() { return isInitializedRef.current },
    forceInitialize: initializeFilters
  }
}
