import { create } from 'zustand'

export const useAlertStore = create((set, get) => ({
  alerts: [],
  activeEmergency: null,
  emergencyTimer: null,
  timerSeconds: 180, // 3 minutes

  addAlert: (alert) => set((state) => ({
    alerts: [{ ...alert, id: Date.now() }, ...state.alerts].slice(0, 100)
  })),

  setActiveEmergency: (emergency) => set({ activeEmergency: emergency }),

  startEmergencyTimer: (emergency) => {
    set({ activeEmergency: emergency, timerSeconds: 180 })
    if(navigator.vibrate){
      navigator.vibrate([500, 200, 500, 200, 500])
    }
    const interval = setInterval(() => {
      const { timerSeconds } = get()
      if(timerSeconds%30===0 && navigator.vibrate){
        navigator.vibrate([300, 100, 300])
      }
      if (timerSeconds <= 0) {
        clearInterval(interval)
        get().dispatchEmergency()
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
        fetch(`http://localhost:8000/api/medical/alerts/${activeEmergency.db_id}/outcome?outcome=patient_safe`, {
            method: 'PATCH'
        }).catch(console.error)
    }
    set(state => ({
        alerts: state.alerts.map(a =>
            a.db_id === activeEmergency?.db_id
                ? { ...a, outcome: 'patient_safe' }
                : a
        ),
        activeEmergency: null,
        emergencyTimer: null,
        timerSeconds: 180
    }))
},

  dispatchEmergency: async () => {
    const { activeEmergency } = get()
    
    try {
        // Get user location
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const { latitude, longitude } = pos.coords
            
            const response = await fetch('http://localhost:8000/api/emergency/dispatch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    session_id: activeEmergency.session_id,
                    lat: latitude,
                    lon: longitude,
                    distress_type: activeEmergency.distress_type
                })
            })
            
            const data = await response.json()
            console.log('Emergency dispatched:', data)
            
            // Store hospitals for map display
            set({ 
                nearbyHospitals: data.hospitals,
                dispatchAddress: data.address
            })
        })
    } catch (err) {
        console.error('Dispatch failed:', err)
    }
},
immediateDispatch: async () => {
    const { activeEmergency, emergencyTimer } = get()
    
    // Clear timer first
    if (emergencyTimer) clearInterval(emergencyTimer)
    
    // Then dispatch same as timer expiry
    await get().dispatchEmergency()
    
    set({ activeEmergency: null, emergencyTimer: null, timerSeconds: 180 })
},

cancelEmergency: () => {
    const { emergencyTimer, activeEmergency } = get()
    if (emergencyTimer) clearInterval(emergencyTimer)
    
    // Tell backend it was cancelled
    if (activeEmergency) {
        fetch('http://localhost:8000/api/emergency/cancel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: activeEmergency.session_id })
        }).catch(console.error)
    }
    
    set({ activeEmergency: null, emergencyTimer: null, timerSeconds: 180 })
},
}))