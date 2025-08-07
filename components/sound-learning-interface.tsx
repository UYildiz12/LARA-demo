'use client'

import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useAudioProcessor } from '@/hooks/useAudioProcessor'
import AudioControls from './audio-controls'
import RoomVisualization from './room-visualization'

export default function SoundLearningInterface() {
  const [materialType, setMaterialType] = useState<'treated' | 'mixed' | 'hard'>('mixed')
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null)
  
  const {
    roomSize,
    audioSource,
    isPlaying,
    isRecording,
    frequencyData,
    audioContext,
    sourceNode,
    setAudioSource,
    handleRoomSizeChange,
    handleFileUpload,
    playSound
  } = useAudioProcessor()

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
          <RoomVisualization 
            roomSize={roomSize}
            isPlaying={isPlaying}
            isRecording={isRecording}
            frequencyData={frequencyData}
            audioContext={audioContext || undefined}
            sourceNode={sourceNode || undefined}
            materialType={materialType}
          />
          
          {/* Material Selector */}
          <div className="bg-white/90 backdrop-blur-sm rounded-xl p-4 shadow-lg border border-white/20">
            <h3 className="text-sm font-semibold text-gray-800 mb-3 text-center">Room Material</h3>
            <div className="flex space-x-2">
              <button
                onClick={() => setMaterialType('treated')}
                className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  materialType === 'treated'
                    ? 'bg-green-500 text-white shadow-md'
                    : 'bg-white text-gray-700 hover:bg-green-50 border border-green-200'
                }`}
              >
                Soft
              </button>
              <button
                onClick={() => setMaterialType('mixed')}
                className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  materialType === 'mixed'
                    ? 'bg-yellow-500 text-white shadow-md'
                    : 'bg-white text-gray-700 hover:bg-yellow-50 border border-yellow-200'
                }`}
              >
                Mixed
              </button>
              <button
                onClick={() => setMaterialType('hard')}
                className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  materialType === 'hard'
                    ? 'bg-red-500 text-white shadow-md'
                    : 'bg-white text-gray-700 hover:bg-red-50 border border-red-200'
                }`}
              >
                Hard
              </button>
            </div>
            <div className="text-xs text-gray-600 mt-2 text-center">
              {materialType === 'treated' && 'Carpets, curtains, soft furniture'}
              {materialType === 'mixed' && 'Typical living room with mixed surfaces'}
              {materialType === 'hard' && 'Concrete, tile, glass surfaces'}
            </div>
          </div>
          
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
          
          <AudioControls
            roomSize={roomSize}
            audioSource={audioSource}
            isPlaying={isPlaying}
            isRecording={isRecording}
            onRoomSizeChange={handleRoomSizeChange}
            onAudioSourceChange={setAudioSource}
            onFileUpload={handleFileUploadWithName}
            onPlaySound={playSound}
          />
        </div>

        {/* Right Panel - Educational Content */}
        <div className="p-8 bg-white relative">
          <div className="h-full flex flex-col">
            {/* Header */}
            <h1 className="text-4xl font-bold text-gray-900 mb-8 tracking-tight">
              SOUND AND HEARING
            </h1>

            {/* Main Concept Box */}
            <div className="bg-purple-200 rounded-2xl p-6 mb-6">
              <p className="text-gray-800 text-lg leading-relaxed">
                Reverberation is the persistence of sound in a space after the source has stopped. 
                The larger the space and the harder its surfaces, the greater the reverberation.
              </p>
            </div>

            {/* Interactive Instructions */}
            <div className="bg-blue-50 rounded-xl p-4 mb-4">
              <h3 className="font-semibold text-blue-900 mb-2">Try It Yourself!</h3>
              <p className="text-blue-800 text-sm">
                Use the controls on the left to adjust room size and material type. 
                Notice how the reverb changes with different materials - soft surfaces absorb sound 
                while hard surfaces reflect it. Watch the blue waves from the person and how room material colors show different reflections!
              </p> 
            </div>

            {/* Material Legend */}
            <div className="bg-gradient-to-r from-green-100 via-yellow-100 to-red-100 rounded-xl p-4 mb-4">
              <h3 className="font-semibold text-gray-900 mb-2">Room Materials</h3>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="text-center">
                  <div className="w-4 h-4 bg-green-500 rounded mx-auto mb-1"></div>
                  <div className="font-medium">Soft</div>
                  <div className="text-gray-600">Absorbs sound</div>
                </div>
                <div className="text-center">
                  <div className="w-4 h-4 bg-yellow-500 rounded mx-auto mb-1"></div>
                  <div className="font-medium">Mixed</div>
                  <div className="text-gray-600">Balanced</div>
                </div>
                <div className="text-center">
                  <div className="w-4 h-4 bg-red-500 rounded mx-auto mb-1"></div>
                  <div className="font-medium">Hard</div>
                  <div className="text-gray-600">Reflects sound</div>
                </div>
              </div>
            </div>

            {/* Detailed Explanation */}
            <div className="flex-1 space-y-4">
              <p className="text-gray-700 leading-relaxed">
                Imagine you sing in a room. The sound waves travel outward in all directions until they hit a surface, like a wall or ceiling. These surfaces bounce the sound waves back into the room. These bounced sound waves are what we hear as reverberation or an echo.
              </p>

              <p className="text-gray-700 font-semibold">
                The amount of reverberation depends on two things:
              </p>

              <div className="space-y-3">
                <p className="text-gray-700">
                  <span className="font-semibold">Room Materials:</span> 
                  <span className="text-green-600 font-medium"> Soft materials</span> like carpets and curtains absorb sound waves, reducing reverberation. 
                  <span className="text-red-600 font-medium"> Hard materials</span> like concrete and glass reflect sound waves, creating more reverberation.
                  <span className="text-yellow-600 font-medium"> Mixed materials</span> create balanced acoustics typical of living spaces.
                </p>

                <p className="text-gray-700">
                  <span className="font-semibold">Room Size:</span> In a small room, sound waves quickly hit walls and are absorbed or reflected back quickly, leading to less reverberation. In a large space like a hall, sound waves travel further before hitting a surface, resulting in a longer echo and more reverberation.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
