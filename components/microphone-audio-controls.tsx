'use client'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Upload, Mic, Volume2, Play, Square } from 'lucide-react'
import { useRef } from 'react'

interface MicrophoneAudioControlsProps {
  audioSource: 'default' | 'upload' | 'microphone'
  isPlaying: boolean
  isRecording: boolean
  onAudioSourceChange: (source: 'default' | 'upload' | 'microphone') => void
  onFileUpload: (file: File) => void
  onPlaySound: () => void
}

export default function MicrophoneAudioControls({
  audioSource,
  isPlaying,
  isRecording,
  onAudioSourceChange,
  onFileUpload,
  onPlaySound
}: MicrophoneAudioControlsProps) {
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

  return (
    <Card className="w-full p-3 space-y-3 bg-gradient-to-br from-white to-blue-50 backdrop-blur-sm border-2 border-blue-200 shadow-xl">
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
            <div className="text-xs text-red-500">Speak into your microphone to test pickup patterns</div>
          </div>
        </div>
      )}

    </Card>
  )
}
