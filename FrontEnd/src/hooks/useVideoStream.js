import { useRef, useCallback } from 'react'
import { useStreamStore } from '../stores/streamStore'
import { useAlertStore } from '../stores/alertStore'

const BACKEND_WS = import.meta.env.VITE_BACKEND_WS || 'ws://localhost:8000'

export const useVideoStream = (patientId) => {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const wsRef = useRef(null)
  const intervalRef = useRef(null)

  const {
    setStreaming, setSessionId, setMotionScore,
    setAnalyzing, setLastAnalysis, setConnectionStatus
  } = useStreamStore()
  const { addAlert, startEmergencyTimer } = useAlertStore()

  const startStream = useCallback(async () => {
    setConnectionStatus('connecting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, frameRate: 10 },
        audio: false
      })

      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }

      const sessionId = `session_${Date.now()}`
      setSessionId(sessionId)

      const ws = new WebSocket(`${BACKEND_WS}/api/stream/ws/${sessionId}`)
      wsRef.current = ws

      ws.onopen = () => {
        console.log('WebSocket connected')
        setStreaming(true)
        setConnectionStatus('connected')

        // Send patient_id immediately on connect
        ws.send(JSON.stringify({
          type: 'register',
          patient_id: patientId
        }))
        console.log(`[Stream] Registered patient_id: ${patientId}`)

        intervalRef.current = setInterval(() => {
          if (
            canvasRef.current &&
            videoRef.current &&
            videoRef.current.readyState === 4
          ) {
            const ctx = canvasRef.current.getContext('2d')
            ctx.drawImage(videoRef.current, 0, 0, 320, 240)
            const frameData = canvasRef.current.toDataURL('image/jpeg', 0.5)
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'frame', data: frameData }))
            }
          }
        }, 1000)
      }

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data)

        if (message.type === 'motion_score') {
          setMotionScore(message.score)
          setAnalyzing(message.analyzing)
        }

        if (message.type === 'analysis_result') {
          const result = message.result
          if (!result) return
          const routing = message.routing
          setLastAnalysis({ ...result, routing })

          if (result.distress_detected && result.confidence > 0.6) {
            const alert = {
              ...result,
              routing,
              session_id: sessionId,
              timestamp: new Date().toISOString(),
              id: Date.now(),
              outcome: 'pending'
            }
            addAlert(alert)
            if (routing === 'emergency') {
              startEmergencyTimer(alert)
            }
          }
        }
      }

      ws.onerror = () => setConnectionStatus('error')

      ws.onclose = () => {
        setStreaming(false)
        setConnectionStatus('disconnected')
        clearInterval(intervalRef.current)
        if (videoRef.current?.srcObject) {
          videoRef.current.srcObject.getTracks().forEach(t => t.stop())
        }
      }

    } catch (err) {
      console.error('Camera access failed:', err)
      setConnectionStatus('error')
    }
  }, [patientId])

  const stopStream = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    if (wsRef.current) wsRef.current.close()
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(t => t.stop())
    }
    setStreaming(false)
    setConnectionStatus('disconnected')
  }, [])

  return { videoRef, canvasRef, startStream, stopStream }
}