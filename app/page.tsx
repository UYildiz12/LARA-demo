import Link from 'next/link'
import { ArrowRight, Volume2, Mic, Settings } from 'lucide-react'

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50">
      <div className="max-w-7xl mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <h1 className="text-6xl font-bold text-gray-900 mb-6 tracking-tight">
            Welcome to <span className="text-purple-600">LARA</span>
          </h1>
          <p className="text-xl text-gray-700 mb-8 max-w-3xl mx-auto leading-relaxed">
            Learning Audio Recording Arts - An interactive educational platform for understanding 
            sound, acoustics, microphones, and signal processing through hands-on exploration.
          </p>
          <div className="flex justify-center">
            <Link 
              href="/sound-and-hearing"
              className="bg-purple-600 text-white px-8 py-4 rounded-xl hover:bg-purple-700 transition-colors font-semibold text-lg flex items-center gap-2"
            >
              Start Learning <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>

        {/* Course Modules */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <Link href="/sound-and-hearing" className="group">
            <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1">
              <div className="bg-purple-100 w-16 h-16 rounded-xl flex items-center justify-center mb-6 group-hover:bg-purple-200 transition-colors">
                <Volume2 className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-4">Sound and Hearing</h3>
              <p className="text-gray-600 mb-4">
                Explore how sound waves behave in different environments. Learn about reverberation, 
                room acoustics, and how materials affect sound propagation.
              </p>
              <div className="flex items-center text-purple-600 font-semibold">
                Explore Interactive Demo <ArrowRight className="w-4 h-4 ml-2" />
              </div>
            </div>
          </Link>

          <Link href="/microphones" className="group">
            <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1">
              <div className="bg-blue-100 w-16 h-16 rounded-xl flex items-center justify-center mb-6 group-hover:bg-blue-200 transition-colors">
                <Mic className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-4">Microphones</h3>
              <p className="text-gray-600 mb-4">
                Discover different types of microphones, their characteristics, and applications. 
                Learn about polar patterns and frequency response.
              </p>
              <div className="flex items-center text-blue-600 font-semibold">
                Learn About Microphones <ArrowRight className="w-4 h-4 ml-2" />
              </div>
            </div>
          </Link>

          <Link href="/signal-processors" className="group">
            <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-1">
              <div className="bg-green-100 w-16 h-16 rounded-xl flex items-center justify-center mb-6 group-hover:bg-green-200 transition-colors">
                <Settings className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-4">Signal Processors</h3>
              <p className="text-gray-600 mb-4">
                Understand how audio signals are processed and modified. Explore EQ, compression, 
                reverb, and other essential audio processing tools.
              </p>
              <div className="flex items-center text-green-600 font-semibold">
                Discover Audio Processing <ArrowRight className="w-4 h-4 ml-2" />
              </div>
            </div>
          </Link>
        </div>

        {/* Features Section */}
        <div className="bg-white rounded-3xl p-8 shadow-lg">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-8">
            Interactive Learning Features
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="bg-purple-100 w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-3">
                <div className="w-6 h-6 bg-purple-600 rounded-full"></div>
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Visual Simulations</h4>
              <p className="text-sm text-gray-600">See sound waves in action with real-time visualizations</p>
            </div>
            <div className="text-center">
              <div className="bg-blue-100 w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-3">
                <div className="w-6 h-6 bg-blue-600 rounded-full"></div>
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Interactive Controls</h4>
              <p className="text-sm text-gray-600">Adjust parameters and hear the changes instantly</p>
            </div>
            <div className="text-center">
              <div className="bg-green-100 w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-3">
                <div className="w-6 h-6 bg-green-600 rounded-full"></div>
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Real Audio Processing</h4>
              <p className="text-sm text-gray-600">Upload your own audio files for analysis</p>
            </div>
            <div className="text-center">
              <div className="bg-yellow-100 w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-3">
                <div className="w-6 h-6 bg-yellow-600 rounded-full"></div>
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Educational Content</h4>
              <p className="text-sm text-gray-600">Learn theory alongside practical demonstrations</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
