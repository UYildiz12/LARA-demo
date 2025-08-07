'use client'

import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Card } from '@/components/ui/card'
import { Upload, Mic, Volume2, Play, Square, Waves } from 'lucide-react'
import { useRef } from 'react'

interface AudioControlsProps {
  roomSize: number
  audioSource: 'default' | 'upload' | 'microphone'
  isPlaying: boolean
  isRecording: boolean
  onRoomSizeChange: (size: number) => void
  onAudioSourceChange: (source: 'default' | 'upload' | 'microphone') => void
  onFileUpload: (file: File) => void
  onPlaySound: () => void
}

export default function AudioControls({
  roomSize,
  audioSource,
  isPlaying,
  isRecording,
  onRoomSizeChange,
  onAudioSourceChange,
  onFileUpload,
  onPlaySound
}: AudioControlsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      // Validate file type
      if (!file.type.startsWith('audio/')) {
        alert('Please select an audio file (.mp3, .wav, .m4a, etc.)')
        return
      }
      
      // Validate file size (max 50MB)
      const maxSize = 50 * 1024 * 1024 // 50MB
      if (file.size > maxSize) {
        alert('File size too large. Please select a file smaller than 50MB.')
        return
      }
      
      onFileUpload(file)
      onAudioSourceChange('upload')
    }
  }

  const getRoomDescription = (size: number) => {
    if (size < 15) return { name: 'Closet', desc: 'Very dry, immediate sound' }
    if (size < 30) return { name: 'Small Room', desc: 'Short reverb, intimate' }
    if (size < 50) return { name: 'Living Room', desc: 'Natural reverb, comfortable' }
    if (size < 70) return { name: 'Large Room', desc: 'Rich reverb, spacious' }
    if (size < 85) return { name: 'Concert Hall', desc: 'Long reverb, majestic' }
    return { name: 'Cathedral', desc: 'Very long reverb, ethereal' }
  }

  const roomInfo = getRoomDescription(roomSize)

  return (
    <Card className="w-115 p-3 space-y-3 bg-gradient-to-br from-white to-blue-50 backdrop-blur-sm border-2 border-blue-200 shadow-xl">
      {/* Room Size Control */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-gray-800 flex items-center gap-2">
            <Waves className="w-4 h-4 text-blue-600" />
            Room Acoustics
          </label>
          <div className="text-right">
            <div className="text-lg font-bold text-blue-600">{roomSize}%</div>
            <div className="text-xs text-gray-600">{roomInfo.name}</div>
          </div>
        </div>
        
        <Slider
          value={[roomSize]}
          onValueChange={(value) => onRoomSizeChange(value[0])}
          max={100}
          min={1}
          step={1}
          className="w-full"
        />
        
        <div className="flex justify-between text-xs text-gray-500">
          <span>Closet</span>
          <span>Cathedral</span>
        </div>
        
        <div className="bg-blue-100 rounded-lg p-2 text-center h-14 flex flex-col justify-center">
          <div className="text-sm font-medium text-blue-900">{roomInfo.desc}</div>
          <div className="text-xs text-blue-700 mt-1">
            RT60: ~{(0.2 + (Math.pow(roomSize / 100, 1.5) * 4)).toFixed(1)} seconds
          </div>
        </div>
      </div>

      {/* Audio Source Selection */}
      <div className="space-y-2">
        <label className="text-sm font-semibold text-gray-800">Audio Source</label>
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant={audioSource === 'default' ? 'default' : 'outline'}
            size="sm"
            onClick={() => onAudioSourceChange('default')}
            className="flex flex-col items-center gap-1 h-auto py-3"
          >
            <Volume2 className="w-5 h-5" />
            <span className="text-xs">Test Tone</span>
          </Button>
          
          <Button
            variant={audioSource === 'upload' ? 'default' : 'outline'}
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className={`flex flex-col items-center gap-1 h-auto py-3 ${
              audioSource === 'upload' ? 'bg-green-600 hover:bg-green-700' : ''
            }`}
          >
            <Upload className="w-5 h-5" />
            <span className="text-xs">
              {audioSource === 'upload' ? 'Change File' : 'Upload'}
            </span>
          </Button>
          
          <Button
            variant={audioSource === 'microphone' ? 'default' : 'outline'}
            size="sm"
            onClick={() => onAudioSourceChange('microphone')}
            className="flex flex-col items-center gap-1 h-auto py-3"
          >
            <Mic className="w-5 h-5" />
            <span className="text-xs">Live</span>
          </Button>
        </div>
      </div>

      {/* Play Control */}
      <Button
        onClick={onPlaySound}
        className="w-full flex items-center justify-center gap-3 h-12 text-lg font-semibold"
      >
        {isRecording ? (
          <>
            <Square className="w-5 h-5" />
            Stop Recording
          </>
        ) : isPlaying ? (
          <>
            <div className="w-5 h-5 flex items-center justify-center">
              <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
            </div>
            Playing...
          </>
        ) : (
          <>
            <Play className="w-5 h-5" />
            {audioSource === 'microphone' ? 'Start Microphone' : 'Play Sound'}
          </>
        )}
      </Button>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Status indicators */}
      {isRecording && (
        <div className="flex items-center gap-3 text-red-600 text-sm bg-red-50 p-3 rounded-lg border border-red-200">
          <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse" />
          <div>
            <div className="font-medium">Recording Active</div>
            <div className="text-xs text-red-500">Speak into your microphone to hear reverb effects</div>
          </div>
        </div>
      )}

    </Card>
  )
}
