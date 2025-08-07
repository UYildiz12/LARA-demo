'use client'

import { useState, useEffect, useRef } from 'react'
import { useAudioProcessor } from '@/hooks/useAudioProcessor'
import AudioControls from './audio-controls'
import { Volume2, VolumeX, RotateCcw, Settings, Waves, Filter, Zap, Upload, Mic, Square, Play } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Slider } from '@/components/ui/slider'
import { Button } from '@/components/ui/button'

export default function SignalProcessorLearningInterface() {
  const [processorType, setProcessorType] = useState<'compressor' | 'filter' | 'gain'>('compressor')
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null)
  
  // Compressor settings (using Web Audio API DynamicsCompressorNode)
  const [threshold, setThreshold] = useState([-24])
  const [ratio, setRatio] = useState([12])
  const [attack, setAttack] = useState([0.003])
  const [release, setRelease] = useState([0.25])
  const [knee, setKnee] = useState([30])
  
  // Filter settings
  const [filterFreq, setFilterFreq] = useState([1000])
  const [filterQ, setFilterQ] = useState([1])
  const [filterType, setFilterType] = useState<BiquadFilterType>('lowpass')
  
  // Gain settings
  const [gainValue, setGainValue] = useState([0])
  
  const {
    audioSource,
    isPlaying,
    isRecording,
    frequencyData,
    audioContext,
    sourceNode,
    setAudioSource,
    handleFileUpload,
    playSound
  } = useAudioProcessor()

  // Audio processing nodes
  const compressorRef = useRef<DynamicsCompressorNode | null>(null)
  const filterRef = useRef<BiquadFilterNode | null>(null)
  const gainRef = useRef<GainNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)

  // Set up audio processing chain
  useEffect(() => {
    if (audioContext && sourceNode) {
      // Create nodes
      const compressor = audioContext.createDynamicsCompressor()
      const filter = audioContext.createBiquadFilter()
      const gain = audioContext.createGain()
      const analyser = audioContext.createAnalyser()
      
      compressorRef.current = compressor
      filterRef.current = filter
      gainRef.current = gain
      analyserRef.current = analyser
      
      // Configure analyser
      analyser.fftSize = 256
      
      // Connect audio chain: source -> gain -> filter -> compressor -> analyser -> destination
      sourceNode.disconnect()
      sourceNode.connect(gain)
      gain.connect(filter)
      filter.connect(compressor)
      compressor.connect(analyser)
      analyser.connect(audioContext.destination)
    }
  }, [audioContext, sourceNode])

  // Update compressor settings
  useEffect(() => {
    if (compressorRef.current) {
      compressorRef.current.threshold.value = threshold[0]
      compressorRef.current.ratio.value = ratio[0]
      compressorRef.current.attack.value = attack[0]
      compressorRef.current.release.value = release[0]
      compressorRef.current.knee.value = knee[0]
    }
  }, [threshold, ratio, attack, release, knee])

  // Update filter settings
  useEffect(() => {
    if (filterRef.current) {
      filterRef.current.type = filterType
      filterRef.current.frequency.value = filterFreq[0]
      filterRef.current.Q.value = filterQ[0]
    }
  }, [filterType, filterFreq, filterQ])

  // Update gain settings
  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = Math.pow(10, gainValue[0] / 20) // Convert dB to linear
    }
  }, [gainValue])

  const handleFileUploadWithName = (file: File) => {
    setUploadedFileName(file.name)
    handleFileUpload(file)
    setAudioSource('upload')
  }

  const resetToDefaults = () => {
    setThreshold([-24])
    setRatio([12])
    setAttack([0.003])
    setRelease([0.25])
    setKnee([30])
    setFilterFreq([1000])
    setFilterQ([1])
    setGainValue([0])
  }


  return (
    <div className="max-w-7xl mx-auto bg-white rounded-3xl shadow-lg overflow-hidden">
      <div className="grid lg:grid-cols-2 min-h-[600px]">
        {/* Left Panel - Audio Processor Controls */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 pt-8 px-6 pb-6 flex flex-col border-4 border-slate-700 rounded-l-3xl justify-start" style={{ minHeight: '100%', height: 'auto' }}>
          {/* Header (aligned with SIGNAL PROCESSORS heading) */}
          <div className="bg-slate-800 rounded-lg p-4 mb-6 border border-slate-600">
            <div className="flex justify-between items-center mb-2">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-green-400" />
                <span className="text-green-400 text-sm font-mono">SIGNAL PROCESSOR</span>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={resetToDefaults}
                  size="sm"
                  className="bg-gray-600 hover:bg-gray-500 text-white px-3 py-1 text-xs"
                >
                  <RotateCcw className="w-3 h-3 mr-1" />
                  RESET
                </Button>
                <Button
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 text-xs"
                >
                  COMPARE
                </Button>
              </div>
            </div>
            <div className="text-gray-400 text-xs">Real-time Processing</div>
          </div>

          {/* Processor Type Selector */}
          <div className="bg-slate-800 rounded-lg p-4 mb-6 border border-slate-600">
            <div className="text-white text-sm mb-3">PROCESSOR TYPE</div>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setProcessorType('compressor')}
                className={`p-2 rounded text-xs font-medium transition-all ${
                  processorType === 'compressor'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-700 text-gray-300 hover:bg-slate-600'
                }`}
              >
                Compressor
              </button>
              <button
                onClick={() => setProcessorType('filter')}
                className={`p-2 rounded text-xs font-medium transition-all ${
                  processorType === 'filter'
                    ? 'bg-green-600 text-white'
                    : 'bg-slate-700 text-gray-300 hover:bg-slate-600'
                }`}
              >
                Filter
              </button>
              <button
                onClick={() => setProcessorType('gain')}
                className={`p-2 rounded text-xs font-medium transition-all ${
                  processorType === 'gain'
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-700 text-gray-300 hover:bg-slate-600'
                }`}
              >
                Gain
              </button>
            </div>
          </div>

          {/* Controls - always render all, but only enable the active one */}
          <div className="space-y-4 flex-1">
            {/* Compressor Controls */}
            <Card className={`bg-slate-800 border-slate-600 p-4 transition-opacity duration-200 ${processorType === 'compressor' ? 'opacity-100' : 'opacity-50 pointer-events-none select-none'}`} style={{ minHeight: 260 }}>
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <Waves className="w-4 h-4 text-blue-400" />
                  <span className="uppercase tracking-wider text-xs font-bold text-blue-300">Compressor Board</span>
                </div>
                <div>
                  <div className="flex justify-between text-sm text-white mb-2">
                    <span>Threshold</span>
                    <span className="text-blue-400 font-mono">{threshold[0]} dB</span>
                  </div>
                  <Slider
                    value={threshold}
                    onValueChange={setThreshold}
                    min={-100}
                    max={0}
                    step={1}
                    className="w-full"
                    disabled={processorType !== 'compressor'}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-sm text-white mb-2">
                    <span>Ratio</span>
                    <span className="text-green-400 font-mono">{ratio[0]}:1</span>
                  </div>
                  <Slider
                    value={ratio}
                    onValueChange={setRatio}
                    min={1}
                    max={20}
                    step={0.1}
                    className="w-full"
                    disabled={processorType !== 'compressor'}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-sm text-white mb-2">
                    <span>Attack</span>
                    <span className="text-yellow-400 font-mono">{(attack[0] * 1000).toFixed(1)} ms</span>
                  </div>
                  <Slider
                    value={attack}
                    onValueChange={setAttack}
                    min={0}
                    max={1}
                    step={0.001}
                    className="w-full"
                    disabled={processorType !== 'compressor'}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-sm text-white mb-2">
                    <span>Release</span>
                    <span className="text-purple-400 font-mono">{(release[0] * 1000).toFixed(0)} ms</span>
                  </div>
                  <Slider
                    value={release}
                    onValueChange={setRelease}
                    min={0}
                    max={1}
                    step={0.01}
                    className="w-full"
                    disabled={processorType !== 'compressor'}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-sm text-white mb-2">
                    <span>Knee</span>
                    <span className="text-orange-400 font-mono">{knee[0]} dB</span>
                  </div>
                  <Slider
                    value={knee}
                    onValueChange={setKnee}
                    min={0}
                    max={40}
                    step={1}
                    className="w-full"
                    disabled={processorType !== 'compressor'}
                  />
                </div>
              </div>
            </Card>
            {/* Filter Controls */}
            <Card className={`bg-slate-800 border-slate-600 p-4 transition-opacity duration-200 ${processorType === 'filter' ? 'opacity-100' : 'opacity-50 pointer-events-none select-none'}`} style={{ minHeight: 260 }}>
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <Filter className="w-4 h-4 text-green-400" />
                  <span className="uppercase tracking-wider text-xs font-bold text-green-300">Filter Board</span>
                </div>
                <div>
                  <div className="text-white text-sm mb-3">Filter Type</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['lowpass', 'highpass', 'bandpass', 'notch'] as BiquadFilterType[]).map((type) => (
                      <button
                        key={type}
                        onClick={() => setFilterType(type)}
                        className={`p-2 rounded text-xs font-medium transition-all ${
                          filterType === type
                            ? 'bg-green-600 text-white'
                            : 'bg-slate-700 text-gray-300 hover:bg-slate-600'
                        }`}
                        disabled={processorType !== 'filter'}
                      >
                        {type.charAt(0).toUpperCase() + type.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm text-white mb-2">
                    <span>Frequency</span>
                    <span className="text-green-400 font-mono">{filterFreq[0]} Hz</span>
                  </div>
                  <Slider
                    value={filterFreq}
                    onValueChange={setFilterFreq}
                    min={20}
                    max={20000}
                    step={10}
                    className="w-full"
                    disabled={processorType !== 'filter'}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-sm text-white mb-2">
                    <span>Q (Resonance)</span>
                    <span className="text-blue-400 font-mono">{filterQ[0].toFixed(1)}</span>
                  </div>
                  <Slider
                    value={filterQ}
                    onValueChange={setFilterQ}
                    min={0.1}
                    max={30}
                    step={0.1}
                    className="w-full"
                    disabled={processorType !== 'filter'}
                  />
                </div>
              </div>
            </Card>
            {/* Gain Controls */}
            <Card className={`bg-slate-800 border-slate-600 p-4 transition-opacity duration-200 w-full ${processorType === 'gain' ? 'opacity-100' : 'opacity-50 pointer-events-none select-none'}`} style={{ minHeight: 120 }}>
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-4 h-4 text-orange-400" />
                  <span className="uppercase tracking-wider text-xs font-bold text-orange-300">Gain Board</span>
                </div>
                <div>
                  <div className="flex justify-between text-sm text-white mb-2">
                    <span>Gain</span>
                    <span className="text-orange-400 font-mono">{gainValue[0]} dB</span>
                  </div>
                  <Slider
                    value={gainValue}
                    onValueChange={setGainValue}
                    min={-40}
                    max={40}
                    step={0.1}
                    className="w-full"
                    disabled={processorType !== 'gain'}
                  />
                </div>
              </div>
            </Card>
            {/* Audio Source Board - always in the same position below all boards */}
            <div className="mt-4">
              <Card className="w-full p-3 space-y-3 bg-gradient-to-br from-slate-800 to-slate-700 backdrop-blur-sm border-2 border-slate-600 shadow-xl">
                {/* Audio Source Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-semibold text-white flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-green-400" />
                      Audio Source
                    </label>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      variant={audioSource === 'default' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setAudioSource('default')}
                      className={`text-xs ${audioSource === 'default' ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-slate-700 hover:bg-slate-600 text-gray-300 border-slate-600'}`}
                    >
                      Demo
                    </Button>
                    <Button
                      variant={audioSource === 'upload' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => {
                        const input = document.createElement('input')
                        input.type = 'file'
                        input.accept = 'audio/*'
                        input.onchange = (e) => {
                          const file = (e.target as HTMLInputElement).files?.[0]
                          if (file) {
                            if (!file.type.startsWith('audio/')) {
                              alert('Please select an audio file (.mp3, .wav, .m4a, etc.)')
                              return
                            }
                            const maxSize = 50 * 1024 * 1024 // 50MB
                            if (file.size > maxSize) {
                              alert('File size too large. Please select a file smaller than 50MB.')
                              return
                            }
                            handleFileUploadWithName(file)
                          }
                        }
                        input.click()
                      }}
                      className={`text-xs ${audioSource === 'upload' ? 'bg-green-600 hover:bg-green-500 text-white' : 'bg-slate-700 hover:bg-slate-600 text-gray-300 border-slate-600'}`}
                    >
                      <Upload className="w-3 h-3 mr-1" />
                      Upload
                    </Button>
                    <Button
                      variant={audioSource === 'microphone' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setAudioSource('microphone')}
                      className={`text-xs ${audioSource === 'microphone' ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-slate-700 hover:bg-slate-600 text-gray-300 border-slate-600'}`}
                    >
                      <Mic className="w-3 h-3 mr-1" />
                      Mic
                    </Button>
                  </div>
                </div>
                {/* Playback Controls */}
                <div className="flex justify-center pt-2">
                  <Button
                    onClick={playSound}
                    disabled={isRecording}
                    size="lg"
                    className={`font-bold ${isPlaying ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-green-600 hover:bg-green-500 text-white'}`}
                  >
                    {isPlaying ? (
                      <>
                        <Square className="w-4 h-4 mr-2" />
                        STOP
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 mr-2" />
                        PLAY
                      </>
                    )}
                  </Button>
                </div>
              </Card>
            </div>
          </div>

          {/* Add consistent margin below all boards before audio source */}
          <div className="mb-4" />

          {/* Audio Status */}
          {isPlaying && (
            <div className="bg-green-900/50 border border-green-500 rounded-lg p-3 mt-4">
              <div className="flex items-center justify-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-green-300 text-sm font-medium">Processing Audio</span>
              </div>
            </div>
          )}

          {/* File Upload Status */}
          {uploadedFileName && (
            <div className="bg-slate-800/90 backdrop-blur-sm rounded-xl p-3 shadow-lg border border-slate-600 mt-4">
              <h3 className="text-sm font-semibold text-white mb-2 text-center">Uploaded Audio</h3>
              <div className="bg-blue-900/50 border border-blue-500 rounded-lg p-2">
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span className="text-xs text-blue-300 font-medium truncate max-w-[200px]">
                    {uploadedFileName}
                  </span>
                </div>
                <div className="text-xs text-blue-400 text-center mt-1">Ready to process</div>
              </div>
            </div>
          )}
          
        </div>

        {/* Right Panel - Educational Content */}
        <div className="p-8 bg-white relative">
          <div className="h-full flex flex-col">
            {/* Header */}
            <div className="mb-8">
              <h1 className="text-4xl font-bold text-gray-900 tracking-tight mb-4">
                SIGNAL PROCESSORS
              </h1>
              <div className="bg-purple-100 rounded-2xl p-6">
                <p className="text-gray-800 text-lg leading-relaxed">
                  {processorType === 'compressor' && (
                    "A compressor in audio editing reduces the dynamic range of a signal by making loud sounds quieter and quiet sounds louder, helping to achieve a more balanced and consistent volume. It works by automatically lowering the gain when the input exceeds a set threshold, based on parameters like ratio, attack, and release."
                  )}
                  {processorType === 'filter' && (
                    "Frequency filters are essential tools for shaping the tonal character of audio signals. They allow you to selectively attenuate or emphasize specific frequency ranges, removing unwanted noise like rumble or hiss while enhancing desirable frequencies. Filters work by applying mathematical algorithms that modify the amplitude of different frequency components in real-time."
                  )}
                  {processorType === 'gain' && (
                    "Gain control is the fundamental building block of all audio processing, providing precise control over signal amplitude. It determines the overall volume level and signal strength throughout your audio chain. Proper gain staging ensures optimal signal-to-noise ratio while preventing distortion and maintaining audio fidelity."
                  )}
                </p>
              </div>
            </div>

                  {/* Interactive Instructions */}
            <div className="bg-blue-50 rounded-xl p-4 mb-4">
              <h3 className="font-semibold text-blue-900 mb-2">Try It Yourself!</h3>
              <p className="text-blue-800 text-sm">
                Use the controls on the left to experiment with different audio processors. 
                Adjust the parameters for Compressor, Filter, or Gain and listen to how the sound changes in real time. 
                Upload your own audio or use the demo to explore how each processor affects the signal!
              </p>
            </div>
            {/* Content based on processor type */}
            <div className="space-y-4 flex-1">
              {processorType === 'compressor' && (
                <>
                  <div className="bg-blue-50 rounded-xl p-6">
                    <h3 className="font-semibold text-blue-900 mb-4 text-lg">🎛️ Dynamic Range Compressor</h3>
                    <p className="text-blue-800 text-base mb-4 leading-relaxed">
                      A compressor is a dynamic range processing tool that automatically adjusts 
                      the volume of an audio signal to create a more consistent and balanced output. 
                      It works by reducing the level of the loudest parts of the signal and boosting 
                      the quieter portions, thereby narrowing the dynamic range.
                    </p>
                    
                    <div className="space-y-3">
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-blue-900 mb-2">Threshold: {threshold[0]} dB</h4>
                        <p className="text-blue-800 text-sm">
                          The threshold determines the level at which the compressor starts to work. 
                          When the signal exceeds the threshold, the compressor applies its compression effect. 
                          Signals below the threshold pass through unaffected.
                        </p>
                      </div>
                      
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-blue-900 mb-2">Ratio: {ratio[0]}:1</h4>
                        <p className="text-blue-800 text-sm">
                          The ratio specifies the amount of compression applied. A 4:1 ratio means 
                          that for every 4 dB the input exceeds the threshold, the output only 
                          increases by 1 dB. Higher ratios result in more aggressive compression.
                        </p>
                      </div>
                      
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-blue-900 mb-2">Attack: {(attack[0] * 1000).toFixed(1)} ms</h4>
                        <p className="text-blue-800 text-sm">
                          Attack time controls how quickly the compressor responds to signals above 
                          the threshold. Fast attack times catch transients but can sound aggressive, 
                          while slower attack times preserve punch and impact.
                        </p>
                      </div>
                      
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-blue-900 mb-2">Release: {(release[0] * 1000).toFixed(0)} ms</h4>
                        <p className="text-blue-800 text-sm">
                          Release time determines how quickly the compressor stops compressing 
                          after the signal falls below the threshold. This affects the breathing 
                          and pumping characteristics of the compression.
                        </p>
                      </div>
                      
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-blue-900 mb-2">Knee: {knee[0]} dB</h4>
                        <p className="text-blue-800 text-sm">
                          The knee controls the smoothness of the compression transition. A soft knee 
                          (higher value) creates a gradual compression curve, while a hard knee 
                          (lower value) creates an abrupt transition at the threshold.
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {processorType === 'filter' && (
                <>
                  <div className="bg-green-50 rounded-xl p-6">
                    <h3 className="font-semibold text-green-900 mb-4 text-lg">🔊 Frequency Filter</h3>
                    <p className="text-green-800 text-base mb-4 leading-relaxed">
                      Frequency filters are fundamental tools for shaping the tonal character of audio. 
                      They selectively attenuate or emphasize certain frequency ranges in the audio signal, 
                      allowing you to remove unwanted frequencies like rumble, hiss, or resonances, 
                      while enhancing desirable frequencies.
                    </p>
                    
                    <div className="space-y-3">
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-green-900 mb-2">Filter Type: {filterType.charAt(0).toUpperCase() + filterType.slice(1)}</h4>
                        <p className="text-green-800 text-sm">
                          <strong>Low-pass filters</strong> allow low frequencies through while removing highs. 
                          <strong>High-pass filters</strong> do the opposite, removing low frequencies. 
                          <strong>Band-pass filters</strong> only allow a specific frequency range through, 
                          while <strong>notch filters</strong> remove a narrow frequency band.
                        </p>
                      </div>
                      
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-green-900 mb-2">Frequency: {filterFreq[0]} Hz</h4>
                        <p className="text-green-800 text-sm">
                          The cutoff frequency determines where the filter begins to take effect. 
                          For low-pass and high-pass filters, this is where the signal starts to 
                          be attenuated. The human hearing range spans from about 20 Hz to 20,000 Hz.
                        </p>
                      </div>
                      
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-green-900 mb-2">Q (Quality Factor): {filterQ[0].toFixed(1)}</h4>
                        <p className="text-green-800 text-sm">
                          The Q factor controls the sharpness or resonance of the filter. Higher Q 
                          values create narrower, more precise filtering with potential resonance peaks, 
                          while lower Q values create gentler, more musical slopes without resonance.
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {processorType === 'gain' && (
                <>
                  <div className="bg-orange-50 rounded-xl p-6">
                    <h3 className="font-semibold text-orange-900 mb-4 text-lg">📢 Gain Control</h3>
                    <p className="text-orange-800 text-base mb-4 leading-relaxed">
                      Gain control is the most basic but essential audio processing function. 
                      It amplifies or attenuates the signal level, providing the foundation for 
                      proper signal flow throughout your audio chain. Understanding gain is crucial 
                      for maintaining clean, professional audio quality and preventing distortion.
                    </p>
                    
                    <div className="space-y-3">
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-orange-900 mb-2">Current Gain: {gainValue[0]} dB</h4>
                        <p className="text-orange-800 text-sm">
                          Gain is measured in decibels (dB), where 0 dB means no change to the signal. 
                          Positive values increase the level, and negative values decrease it. 
                          Every +6 dB roughly doubles the signal amplitude, while -6 dB halves it.
                        </p>
                      </div>
                      
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-orange-900 mb-2">Linear Multiplier: {Math.pow(10, gainValue[0] / 20).toFixed(2)}x</h4>
                        <p className="text-orange-800 text-sm">
                          This shows the linear multiplication factor applied to the signal. 
                          A value of 1.0x means no change, values greater than 1.0x amplify the signal, 
                          and values less than 1.0x attenuate it. This is the actual mathematical 
                          operation applied to each audio sample.
                        </p>
                      </div>
                      
                      <div className="bg-white/70 rounded-lg p-3">
                        <h4 className="font-semibold text-orange-900 mb-2">Gain Staging</h4>
                        <p className="text-orange-800 text-sm">
                          Proper gain staging ensures optimal signal-to-noise ratio throughout 
                          your signal chain. Too little gain can introduce noise, while too much 
                          can cause distortion and clipping. The goal is to maintain adequate 
                          levels without overloading any stage of processing.
                        </p>
                      </div>
                      
                      <div className="bg-red-100 rounded-lg p-3 border border-red-200">
                        <h4 className="font-semibold text-red-900 mb-2">⚠️ Important Safety Note</h4>
                        <p className="text-red-800 text-sm">
                          High gain settings can cause sudden loud bursts that may damage your 
                          hearing or equipment. Always start with moderate levels and adjust 
                          gradually. Be especially careful when using headphones or when others 
                          are listening nearby.
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
