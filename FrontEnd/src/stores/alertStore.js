import { create } from 'zustand'

const BACKEND = 'http://localhost:8000'

async function updateOutcomeInDB(dbId, outcome) {
  if (!dbId) return
  try {
    await fetch(
      `${BACKEND}/api/medical/alerts/${dbId}/outcome?outcome=${outcome}`,
      { method: 'PATCH' }
    )
    console.log(`[DB] Outcome updated: ${outcome}`)
  } catch (err) {
    console.error('[DB] Outcome update failed:', err)
  }
}

export const useAlertStore = create((set, get) => ({
  alerts: [],
  activeEmergency: null,
  emergencyTimer: null,
  timerSeconds: 180,
  dispatching: false,
  dispatchedEmergency: null,

  addAlert: (alert) => set((state) => ({
    alerts: [
      { ...alert, id: alert.id || Date.now(), outcome: alert.outcome || 'pending' },
      ...state.alerts.filter(a => a.session_id !== alert.session_id ||
        a.id !== alert.id)
    ].slice(0, 100)
  })),

  startEmergencyTimer: (emergency) => {
    const { emergencyTimer } = get()
    if (emergencyTimer) clearInterval(emergencyTimer)

    set({
      activeEmergency: emergency,
      timerSeconds: 180,
      dispatchedEmergency: null
    })

    if ('vibrate' in navigator) {
      navigator.vibrate([500, 200, 500, 200, 1000])
    }

    const interval = setInterval(() => {
      const { timerSeconds } = get()
      if (timerSeconds % 30 === 0 && 'vibrate' in navigator) {
        navigator.vibrate([300, 100, 300])
      }
      if (timerSeconds <= 0) {
        clearInterval(interval)
        get().autoDispatch()
      } else {
        set({ timerSeconds: timerSeconds - 1 })
      }
    }, 1000)

    set({ emergencyTimer: interval })
  },

  cancelEmergency: () => {
    const { emergencyTimer, activeEmergency } = get()
    if (emergencyTimer) clearInterval(emergencyTimer)

    if (activeEmergency?.db_id) {
      updateOutcomeInDB(activeEmergency.db_id, 'patient_safe')
    }

    set(state => ({
      alerts: state.alerts.map(a =>
        a.session_id === activeEmergency?.session_id && a.outcome === 'pending'
          ? { ...a, outcome: 'patient_safe' }
          : a
      ),
      activeEmergency: null,
      emergencyTimer: null,
      timerSeconds: 180,
      dispatching: false
    }))
  },

  autoDispatch: async () => {
    await get().dispatchEmergency(28.7041, 77.1025)
  },

  dispatchEmergency: async (lat, lon) => {
  const { activeEmergency, dispatching } = get()
  if (dispatching || !activeEmergency) return
  set({ dispatching: true })

  const { emergencyTimer } = get()
  if (emergencyTimer) clearInterval(emergencyTimer)

  // If no coords passed, use defaults
  const finalLat = lat || 28.7041
  const finalLon = lon || 77.1025

  try {
    const response = await fetch(`${BACKEND}/api/emergency/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: activeEmergency.session_id,
        lat: finalLat,
        lon: finalLon,
        distress_type: activeEmergency.distress_type || 'fall'
      })
    })
    const data = await response.json()

    if (activeEmergency?.db_id) {
      await updateOutcomeInDB(activeEmergency.db_id, 'emergency_called')
    }

    const dispatched = {
      ...activeEmergency,
      hospitals: data.hospitals || [],
      address: data.address || '',
      dispatchedAt: new Date().toLocaleTimeString()
    }

    set(state => ({
      alerts: state.alerts.map(a =>
        a.session_id === activeEmergency.session_id && a.outcome === 'pending'
          ? { ...a, outcome: 'emergency_called' }
          : a
      ),
      dispatchedEmergency: dispatched,
      activeEmergency: null,
      emergencyTimer: null,
      timerSeconds: 180,
      dispatching: false
    }))

  } catch (err) {
    console.error('Dispatch failed:', err)
    set({ dispatching: false })
  }
}
}))