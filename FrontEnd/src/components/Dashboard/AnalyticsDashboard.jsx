import { useAlertStore } from '../../stores/alertStore'
import { useMemo } from 'react'

export default function AnalyticsDashboard() {
  const { alerts } = useAlertStore()

  const stats = useMemo(() => {
    const total = alerts.length
    const emergencies = alerts.filter(a => a.urgency === 'critical' || a.urgency === 'high').length
    const falls = alerts.filter(a => a.distress_type === 'fall').length
    const avgConfidence = total > 0
      ? (alerts.reduce((sum, a) => sum + (a.confidence || 0), 0) / total * 100).toFixed(0)
      : 0

    // Alerts by hour (last 24h)
    const byHour = {}
    alerts.forEach(a => {
      const hour = new Date(a.timestamp).getHours()
      byHour[hour] = (byHour[hour] || 0) + 1
    })

    return { total, emergencies, falls, avgConfidence, byHour }
  }, [alerts])

  return (
    <div className="space-y-4">
      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
          <p className="text-gray-400 text-xs">Total Alerts</p>
          <p className="text-white text-3xl font-bold">{stats.total}</p>
        </div>
        <div className="bg-red-900/40 rounded-xl p-4 border border-red-800">
          <p className="text-red-400 text-xs">Emergencies</p>
          <p className="text-red-300 text-3xl font-bold">{stats.emergencies}</p>
        </div>
        <div className="bg-orange-900/40 rounded-xl p-4 border border-orange-800">
          <p className="text-orange-400 text-xs">Falls Detected</p>
          <p className="text-orange-300 text-3xl font-bold">{stats.falls}</p>
        </div>
        <div className="bg-blue-900/40 rounded-xl p-4 border border-blue-800">
          <p className="text-blue-400 text-xs">Avg Confidence</p>
          <p className="text-blue-300 text-3xl font-bold">{stats.avgConfidence}%</p>
        </div>
      </div>

      {/* Recent alert types breakdown */}
      {alerts.length > 0 && (
        <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
          <h3 className="text-gray-400 text-xs mb-3">RECENT DETECTIONS</h3>
          <div className="space-y-2">
            {['fall', 'chest_pain', 'unconscious', 'motionless'].map(type => {
              const count = alerts.filter(a => a.distress_type === type).length
              if (count === 0) return null
              const pct = Math.round((count / alerts.length) * 100)
              return (
                <div key={type}>
                  <div className="flex justify-between text-xs text-gray-400 mb-1">
                    <span className="capitalize">{type.replace('_', ' ')}</span>
                    <span>{count} ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-gray-700 rounded-full">
                    <div
                      className="h-2 bg-red-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {alerts.length === 0 && (
        <div className="text-center text-gray-600 py-6 text-sm">
          No alerts recorded yet
        </div>
      )}
    </div>
  )
}