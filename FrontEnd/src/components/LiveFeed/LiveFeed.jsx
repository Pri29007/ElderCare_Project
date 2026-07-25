import { useVideoStream } from '../../hooks/useVideoStream'
import { useStreamStore } from '../../stores/streamStore'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { Camera, CameraOff, Activity, Eye } from 'lucide-react'

export default function LiveFeed() {
  const { videoRef, canvasRef, startStream, stopStream } = useVideoStream()
  const { isStreaming, motionScore, isAnalyzing, lastAnalysis } = useStreamStore()

  return (
    <div className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800">
      {/* Single Video Area */}
      <div className="relative bg-black" style={{ aspectRatio: '16/9' }}>
        
        {/* Black placeholder when not streaming */}
        {!isStreaming && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950">
            <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mb-4">
              <Eye className="w-8 h-8 text-slate-600" />
            </div>
            <p className="text-slate-500 text-sm">Camera Offline</p>
            <p className="text-slate-700 text-xs mt-1">Click Start Monitoring to begin</p>
          </div>
        )}

        {/* Live video — hidden when not streaming so it doesn't show blank */}
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`w-full h-full object-cover ${isStreaming ? 'block' : 'hidden'}`}
        />

        {/* Hidden canvas for frame capture */}
        <canvas ref={canvasRef} width={640} height={480} className="hidden" />

        {/* Top status badges */}
        {isStreaming && (
          <div className="absolute top-3 left-3 flex gap-2">
            <Badge className="bg-red-600 text-white text-xs px-2 py-0.5">
              ● LIVE
            </Badge>
            {isAnalyzing && (
              <Badge className="bg-yellow-500 text-black text-xs px-2 py-0.5">
                🔍 Analyzing
              </Badge>
            )}
          </div>
        )}

        {/* Motion score */}
        {isStreaming && (
          <div className="absolute bottom-3 right-3 bg-black/70 text-slate-300 text-xs px-2 py-1 rounded-lg">
            Motion: {motionScore.toFixed(1)}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-4 space-y-3">
        <div className="flex gap-3">
          <Button
            onClick={startStream}
            disabled={isStreaming}
            className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-40"
          >
            <Camera className="w-4 h-4 mr-2" />
            Start Monitoring
          </Button>
          <Button
            onClick={stopStream}
            disabled={!isStreaming}
            variant="destructive"
            className="flex-1 disabled:opacity-40"
          >
            <CameraOff className="w-4 h-4 mr-2" />
            Stop
          </Button>
        </div>

        {/* Last analysis result */}
        {lastAnalysis && (
          <div className={`p-3 rounded-xl text-sm border ${
            lastAnalysis.distress_detected
              ? 'bg-red-950/50 border-red-800 text-red-200'
              : 'bg-green-950/50 border-green-900 text-green-300'
          }`}>
            <div className="flex items-center gap-2 mb-1">
              <Activity className="w-3.5 h-3.5" />
              <span className="font-medium text-xs uppercase tracking-wide">
                {lastAnalysis.distress_detected ? '⚠️ Distress Detected' : '✅ All Clear'}
              </span>
              <span className="ml-auto text-xs opacity-60">
                {(lastAnalysis.confidence * 100).toFixed(0)}%
              </span>
            </div>
            <p className="opacity-75 text-xs leading-relaxed">
              {lastAnalysis.description}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}