'use client'

import { useState, useEffect } from 'react'
import { useMicrophoneInterface } from '@/hooks/useMicrophoneInterface'
import MicrophoneAudioControls from './microphone-audio-controls'
import MicrophoneVisualization from './microphone-visualization'

export default function MicrophoneLearningInterface() {
  const [microphoneType, setMicrophoneType] = useState<'cardioid' | 'omnidirectional' | 'figure8'>('cardioid')
  const [soundDirection, setSoundDirection] = useState(0) // 0° = front
  const [sensitivity, setSensitivity] = useState(75)
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null)
  
  // Use the combined hook that manages both audio processing and mic simulation
  const {
    roomSize,
    audioSource,
    isPlaying,
    isRecording,
    frequencyData,
    audioContext,
    sourceNode,
    micSim,
    setAudioSource,
    handleRoomSizeChange,
    handleFileUpload,
    playSound
  } = useMicrophoneInterface(microphoneType, soundDirection)

  // Log microphone simulation updates and provide feedback (reduced logging)
  useEffect(() => {
    if (micSim && micSim.isInitialized) {
      console.log(`✅ Microphone simulation ready: ${microphoneType} at ${soundDirection}°`)
    }
  }, [microphoneType, soundDirection, micSim?.isInitialized])

  // Log when audio context and mic sim are both ready (only once)
  const [hasLoggedReady, setHasLoggedReady] = useState(false)
  useEffect(() => {
    if (audioContext && micSim && micSim.isInitialized && !hasLoggedReady) {
      console.log('🎵 Audio system fully initialized and ready')
      setHasLoggedReady(true)
    }
  }, [audioContext, micSim?.isInitialized, hasLoggedReady])

  const handleFileUploadWithName = (file: File) => {
    setUploadedFileName(file.name)
    handleFileUpload(file)
    setAudioSource('upload')
  }

  return (
    <div className="max-w-7xl mx-auto bg-white rounded-3xl shadow-lg overflow-hidden">
      <div className="grid lg:grid-cols-2 min-h-[600px]">
        {/* Left Panel - Interactive Visualization */}
        <div className="bg-gradient-to-br from-purple-100 to-purple-50 p-4 flex flex-col items-center justify-center border-4 border-purple-300 rounded-l-3xl space-y-3">
          <MicrophoneVisualization 
            microphoneType={microphoneType}
            isActive={isPlaying || isRecording}
            soundDirection={soundDirection}
            sensitivity={sensitivity}
            onSoundDirectionChange={setSoundDirection}
          />
          
          {/* File Upload Status */}
          {uploadedFileName && (
            <div className="bg-white/90 backdrop-blur-sm rounded-xl p-3 shadow-lg border border-white/20">
              <h3 className="text-sm font-semibold text-gray-800 mb-2 text-center">Uploaded Audio</h3>
              <div className="bg-green-50 border border-green-200 rounded-lg p-2">
                <div className="flex items-center justify-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-xs text-green-800 font-medium truncate max-w-[200px]">
                    {uploadedFileName}
                  </span>
                </div>
                <div className="text-xs text-green-600 text-center mt-1">Ready to play</div>
              </div>
            </div>
          )}
          
          <MicrophoneAudioControls
            audioSource={audioSource}
            isPlaying={isPlaying}
            isRecording={isRecording}
            onAudioSourceChange={setAudioSource}
            onFileUpload={handleFileUploadWithName}
            onPlaySound={playSound}
          />
        </div>

        {/* Right Panel - Educational Content */}
        <div className="p-8 bg-white relative">
          <div className="h-full flex flex-col">
            {/* Header with Type Selector */}
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
                  {microphoneType === 'cardioid' && 'UNIDIRECTIONAL'}
                  {microphoneType === 'omnidirectional' && 'OMNIDIRECTIONAL'}
                  {microphoneType === 'figure8' && 'BIDIRECTIONAL'}
                  <br/>
                  <span className="text-2xl">
                    {microphoneType === 'cardioid' && '(CARDIOID)'}
                    {microphoneType === 'omnidirectional' && '(CIRCULAR)'}
                    {microphoneType === 'figure8' && '(FIGURE-8)'}
                  </span>
                </h1>
              </div>
              
              {/* Microphone Type Selector */}
              <div className="bg-gray-50 rounded-xl p-3 shadow-sm border">
                <h3 className="text-xs font-semibold text-gray-700 mb-2 text-center">Pattern Type</h3>
                <div className="flex space-x-1">
                  <button
                    onClick={() => setMicrophoneType('cardioid')}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                      microphoneType === 'cardioid'
                        ? 'bg-blue-500 text-white shadow-md'
                        : 'bg-white text-gray-700 hover:bg-blue-50 border border-blue-200'
                    }`}
                  >
                    Cardioid
                  </button>
                  <button
                    onClick={() => setMicrophoneType('omnidirectional')}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                      microphoneType === 'omnidirectional'
                        ? 'bg-green-500 text-white shadow-md'
                        : 'bg-white text-gray-700 hover:bg-green-50 border border-green-200'
                    }`}
                  >
                    Omni
                  </button>
                  <button
                    onClick={() => setMicrophoneType('figure8')}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                      microphoneType === 'figure8'
                        ? 'bg-purple-500 text-white shadow-md'
                        : 'bg-white text-gray-700 hover:bg-purple-50 border border-purple-200'
                    }`}
                  >
                    Figure-8
                  </button>
                </div>
              </div>
            </div>

            {/* Main Concept Box - Dynamic Content */}
            <div className="bg-purple-200 rounded-2xl p-6 mb-6">
              <p className="text-gray-800 text-lg leading-relaxed">
                {microphoneType === 'cardioid' && (
                  <>Unidirectional microphones focus on sounds coming directly in front of them, 
                  while minizing sounds from the sides and rear.</>
                )}
                {microphoneType === 'omnidirectional' && (
                  <>Omnidirectional microphones pick up sound equally from all directions, 
                  making them ideal for capturing ambient sound or group conversations.</>
                )}
                {microphoneType === 'figure8' && (
                  <>Bidirectional (Figure-8) microphones are sensitive to sounds from the front and back, 
                  while rejecting sounds from the sides.</>
                )}
              </p>
            </div>

            {/* Interactive Instructions */}
            <div className="bg-blue-50 rounded-xl p-4 mb-4">
              <h3 className="font-semibold text-blue-900 mb-2">Try It Yourself!</h3>
              <p className="text-blue-800 text-sm">
                Click anywhere in the room on the left to position the person at different locations. 
                Switch between different microphone types above to see how pickup patterns change. 
                Notice the sensitivity percentages as you move the person to different positions around the microphone.
              </p>
            </div>

            {/* Pattern Legend */}
            <div className="bg-gradient-to-r from-blue-100 via-green-100 to-purple-100 rounded-xl p-4 mb-4">
              <h3 className="font-semibold text-gray-900 mb-2">Pickup Patterns</h3>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="text-center">
                  <div className="w-4 h-4 bg-blue-500 rounded mx-auto mb-1"></div>
                  <div className="font-medium">Cardioid</div>
                  <div className="text-gray-600">Heart-shaped</div>
                </div>
                <div className="text-center">
                  <div className="w-4 h-4 bg-green-500 rounded mx-auto mb-1"></div>
                  <div className="font-medium">Omnidirectional</div>
                  <div className="text-gray-600">All directions</div>
                </div>
                <div className="text-center">
                  <div className="w-4 h-4 bg-purple-500 rounded mx-auto mb-1"></div>
                  <div className="font-medium">Figure-8</div>
                  <div className="text-gray-600">Front & back</div>
                </div>
              </div>
            </div>

            {/* Detailed Explanation - Dynamic Content */}
            <div className="flex-1 space-y-4">
              {microphoneType === 'cardioid' && (
                <>
                  <p className="text-gray-700 leading-relaxed">
                    <strong>"Uni"</strong> means "one" or "single". Unidirectional microphones are most 
                    sensitive to sounds coming directly from the front. Microphones with 
                    this pick-up pattern are less sensitive to sound from the rear and 
                    even less sensitive to sound from the sides compared to 
                    omnidirectional microphones.
                  </p>

                  <p className="text-gray-700 leading-relaxed">
                    The advantage of unidirectional pick-up pattern microphones is that 
                    they pick up less background noise and room reflections than 
                    omnidirectional microphones. Additionally, there is a lower risk of 
                    feedback with unidirectional microphones.
                  </p>

                  <p className="text-gray-700 leading-relaxed">
                    The most commonly used unidirectional pick-up pattern type is 
                    <strong> cardioid</strong>. The name "cardioid" comes from the fact that the polar 
                    pattern of these microphones resembles a heart shape.
                  </p>

                  <p className="text-gray-700 leading-relaxed">
                    When facing directly in front of the sound source, cardioid 
                    microphones are 5-6 dB less sensitive to sound coming from the 
                    sides and approximately 25-30 dB less sensitive to sound from the 
                    back.
                  </p>
                </>
              )}

              {microphoneType === 'omnidirectional' && (
                <>
                  <p className="text-gray-700 leading-relaxed">
                    <strong>"Omni"</strong> means "all" or "every". Omnidirectional microphones 
                    pick up sound equally from all directions - front, back, left, and right. 
                    The pickup pattern forms a perfect circle around the microphone.
                  </p>

                  <p className="text-gray-700 leading-relaxed">
                    These microphones are excellent for recording ambient sound, room tone, 
                    or when you want to capture a natural, spacious sound. They're commonly 
                    used in film production for dialogue recording and in music recording 
                    for capturing room acoustics.
                  </p>

                  <p className="text-gray-700 leading-relaxed">
                    The main advantage of omnidirectional microphones is their natural sound 
                    and consistent pickup regardless of the source position. However, they 
                    also pick up more background noise and room reflections.
                  </p>

                  <p className="text-gray-700 leading-relaxed">
                    Since they pickup sound from all directions, omnidirectional microphones 
                    have a higher risk of feedback in live sound situations compared to 
                    directional microphones.
                  </p>
                </>
              )}

              {microphoneType === 'figure8' && (
                <>
                  <p className="text-gray-700 leading-relaxed">
                    <strong>Figure-8</strong> or bidirectional microphones are sensitive to sounds 
                    coming from the front (0°) and back (180°), while rejecting sounds from 
                    the sides (90° and 270°). The pickup pattern resembles the number "8".
                  </p>

                  <p className="text-gray-700 leading-relaxed">
                    This pickup pattern is useful for recording two people facing each other, 
                    or for creating stereo recordings using mid-side (M-S) microphone techniques. 
                    The side rejection makes them excellent for isolating wanted sounds.
                  </p>

                  <p className="text-gray-700 leading-relaxed">
                    Figure-8 microphones are commonly found in ribbon microphones and some 
                    condenser microphones. They provide a natural, warm sound character and 
                    are popular in studio recording for vocals and instruments.
                  </p>

                  <p className="text-gray-700 leading-relaxed">
                    The strong side rejection (often 20-30 dB) makes figure-8 microphones 
                    excellent for reducing unwanted room noise and focusing on specific 
                    sound sources in controlled recording environments.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
