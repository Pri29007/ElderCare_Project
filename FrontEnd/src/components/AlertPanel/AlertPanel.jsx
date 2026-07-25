import { useAlertStore } from '../../stores/alertStore'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { AlertTriangle, Clock, Phone, CheckCircle } from 'lucide-react'

const urgencyColors = {
  critical: 'bg-red-600',
  high: 'bg-orange-500',
  low: 'bg-yellow-500 text-black',
  none: 'bg-slate-600'
}

export default function AlertPanel() {
  const { alerts, activeEmergency, timerSeconds, cancelEmergency, dispatchEmergency } = useAlertStore()

  const formatTime = (s) => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`

  return (
    <div className="space-y-4">
      {/* Emergency Banner */}
      {activeEmergency && (
        <div className="bg-red-950 border-2 border-red-500 rounded-2xl p-5">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center animate-pulse">
                <AlertTriangle className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-white font-bold text-sm">EMERGENCY DETECTED</p>
                <p className="text-red-400 text-xs capitalize">
                  {activeEmergency.distress_type?.replace('_', ' ')} • {(activeEmergency.confidence * 100).toFixed(0)}% confidence
                </p>
              </div>
            </div>
            {/* Countdown */}
            <div className="text-right">
              <div className="flex items-center gap-1 text-red-300">
                <Clock className="w-4 h-4" />
                <span className="text-2xl font-mono font-bold text-white">
                  {formatTime(timerSeconds)}
                </span>
              </div>
              <p className="text-red-500 text-xs">until auto-dispatch</p>
            </div>
          </div>

          {/* Description */}
          <p className="text-red-200 text-xs bg-red-900/50 rounded-lg p-2 mb-4">
            {activeEmergency.description}
          </p>

          {/* TWO ACTION BUTTONS */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              onClick={cancelEmergency}
              className="bg-slate-700 hover:bg-slate-600 text-white border border-slate-600 flex items-center gap-2"
            >
              <CheckCircle className="w-4 h-4 text-green-400" />
              <span className="text-sm">I'm Safe</span>
            </Button>
            <Button
              onClick={dispatchEmergency}
              className="bg-red-600 hover:bg-red-500 text-white flex items-center gap-2"
            >
              <Phone className="w-4 h-4" />
              <span className="text-sm">Call Now</span>
            </Button>
          </div>

          <p className="text-center text-red-600 text-xs mt-3">
            Services auto-dispatched when timer reaches 0
          </p>
        </div>
      )}

      {/* Alert History */}
      <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
        {alerts.length === 0 ? (
          <div className="text-center text-slate-600 py-12">
            <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No alerts yet</p>
            <p className="text-xs mt-1">Start monitoring to begin</p>
          </div>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className="bg-slate-800/80 rounded-xl p-3 border border-slate-700 hover:border-slate-600 transition-colors"
            >
              <div className="flex items-center gap-2 mb-1">
                <Badge className={`text-xs ${urgencyColors[alert.urgency] || 'bg-slate-600'}`}>
                  {alert.urgency?.toUpperCase()}
                </Badge>
                <span className="text-white text-xs font-medium capitalize">
                  {alert.distress_type?.replace('_', ' ')}
                </span>
                <span className="ml-auto text-slate-500 text-xs">
                  {new Date(alert.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <p className="text-slate-400 text-xs leading-relaxed">
                {alert.description}
              </p>
              <div className="mt-1.5 flex items-center gap-1">
                <div
                  className="h-1 rounded-full bg-blue-500"
                  style={{ width: `${(alert.confidence || 0) * 100}%`, maxWidth: '100%' }}
                />
                <span className="text-slate-600 text-xs ml-1">
                  {((alert.confidence || 0) * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}