import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet'
import { useAlertStore } from '../../stores/alertStore'
import { socket } from '../../lib/socket'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

// Fix Leaflet default marker icons (known Vite issue)
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

// Custom icons
const patientIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
})

const hospitalIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
})

export default function HospitalMap() {
  const [userLocation, setUserLocation] = useState(null)
  const [hospitals, setHospitals] = useState([])
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const { activeEmergency } = useAlertStore()

  // Get user location on mount
  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation([pos.coords.latitude, pos.coords.longitude])
      },
      (err) => console.error('Location error:', err),
      { enableHighAccuracy: true }
    )
  }, [])

  // Fetch hospitals when location is available
  useEffect(() => {
    if (!userLocation) return
    fetchHospitals()
  }, [userLocation])

  // Listen for emergency dispatch event
  useEffect(() => {
    socket.on('emergency_dispatched', (data) => {
      if (data.hospitals) setHospitals(data.hospitals)
      if (data.address) setAddress(data.address)
    })
    return () => socket.off('emergency_dispatched')
  }, [])

  const fetchHospitals = async () => {
    if (!userLocation) return
    setLoading(true)
    try {
      const [lat, lon] = userLocation
      const res = await fetch(
        `http://localhost:8000/api/emergency/hospitals?lat=${lat}&lon=${lon}`
      )
      const data = await res.json()
      setHospitals(data.hospitals || [])
    } catch (err) {
      console.error('Hospital fetch failed:', err)
    } finally {
      setLoading(false)
    }
  }

  if (!userLocation) {
    return (
      <div className="flex items-center justify-center h-64 bg-gray-900 rounded-xl text-gray-400">
        📍 Getting your location...
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Address display */}
      {address && (
        <div className="bg-gray-800 rounded-lg p-3 text-sm text-gray-300">
          📍 <span className="text-white">{address}</span>
        </div>
      )}

      {/* Emergency banner on map */}
      {activeEmergency && (
        <div className="bg-red-900/50 border border-red-500 rounded-lg p-2 text-red-300 text-sm text-center animate-pulse">
          🚨 Emergency active — showing nearest hospitals
        </div>
      )}

      {/* Map */}
      <div className="rounded-xl overflow-hidden border border-gray-700">
        <MapContainer
          center={userLocation}
          zoom={14}
          style={{ height: '350px', width: '100%' }}
        >
          <TileLayer
            attribution='© OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Patient location */}
          <Marker position={userLocation} icon={patientIcon}>
            <Popup>
              <div className="text-center">
                <strong>🏠 Patient Location</strong>
                {address && <p className="text-xs mt-1">{address}</p>}
              </div>
            </Popup>
          </Marker>

          {/* 500m radius circle */}
          <Circle
            center={userLocation}
            radius={500}
            pathOptions={{ color: 'red', fillColor: 'red', fillOpacity: 0.05 }}
          />

          {/* Hospital markers */}
          {hospitals.map((hospital, idx) => (
            <Marker
              key={idx}
              position={[hospital.lat, hospital.lon]}
              icon={hospitalIcon}
            >
              <Popup>
                <div>
                  <strong>🏥 {hospital.name}</strong>
                  <p className="text-xs mt-1">
                    Distance: {hospital.distance_km} km
                  </p>
                  {hospital.phone !== 'Not available' && (
                    <p className="text-xs">📞 {hospital.phone}</p>
                  )}
                  {hospital.address && (
                    <p className="text-xs text-gray-600">{hospital.address}</p>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Hospital list below map */}
      {hospitals.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-gray-400">
            Nearest Hospitals ({hospitals.length} found)
          </h3>
          {hospitals.map((h, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-between p-3 rounded-lg border ${
                idx === 0
                  ? 'bg-blue-900/30 border-blue-600'
                  : 'bg-gray-800 border-gray-700'
              }`}
            >
              <div>
                <p className="text-white text-sm font-medium">
                  {idx === 0 && '⭐ '}{h.name}
                </p>
                {h.address && (
                  <p className="text-gray-400 text-xs">{h.address}</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-blue-400 text-sm font-bold">
                  {h.distance_km} km
                </p>
                {h.phone !== 'Not available' && (
                  <p className="text-gray-400 text-xs">{h.phone}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {loading && (
        <p className="text-center text-gray-500 text-sm">
          Finding nearby hospitals...
        </p>
      )}

      {!loading && hospitals.length === 0 && (
        <p className="text-center text-gray-500 text-sm">
          No hospitals found nearby. Check your location permissions.
        </p>
      )}
    </div>
  )
}