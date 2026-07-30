import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet'
import { socket } from '../../lib/socket'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const patientIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
})

const hospitalIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
})

export default function HospitalMap({ patientAddress }) {
  const [patientLocation, setPatientLocation] = useState(null)
  const [hospitals, setHospitals] = useState([])
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Geocode patient's registered address
  const geocodeAddress = async (addressStr) => {
    try {
      const encoded = encodeURIComponent(addressStr)
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=1`,
        { headers: { 'User-Agent': 'ElderCareAI/1.0' } }
      )
      const data = await res.json()
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat)
        const lon = parseFloat(data[0].lon)
        setPatientLocation([lat, lon])
        setAddress(addressStr)
        return { lat, lon }
      }
    } catch (err) {
      console.error('Geocode failed:', err)
    }
    return null
  }

  const fetchHospitals = async (lat, lon) => {
    setLoading(true)
    try {
      const res = await fetch(
        `http://localhost:8000/api/emergency/hospitals?lat=${lat}&lon=${lon}`
      )
      const data = await res.json()
      setHospitals(data.hospitals || [])
    } catch (err) {
      setError('Could not load hospitals')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const init = async () => {
      if (patientAddress) {
        // Use patient's registered address
        const coords = await geocodeAddress(patientAddress)
        if (coords) {
          await fetchHospitals(coords.lat, coords.lon)
        }
      }
    }
    init()
  }, [patientAddress])

  // Listen for emergency dispatch to update hospitals
  useEffect(() => {
    socket.on('emergency_dispatched', (data) => {
      if (data.hospitals) setHospitals(data.hospitals)
      if (data.address) setAddress(data.address)
    })
    return () => socket.off('emergency_dispatched')
  }, [])

  if (!patientLocation) {
    return (
      <div style={{
        padding: '20px', textAlign: 'center',
        color: '#4a6fa5', fontSize: '13px'
      }}>
        {loading
          ? '📍 Finding hospitals near patient location...'
          : error || '📍 Loading patient location...'}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {address && (
        <div style={{
          background: '#131f38', borderRadius: '8px',
          padding: '8px 12px', fontSize: '12px', color: '#94a3b8'
        }}>
          📍 Patient location: <span style={{ color: 'white' }}>{address}</span>
        </div>
      )}

      <div style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid #1e2d4a' }}>
        <MapContainer
          center={patientLocation}
          zoom={14}
          style={{ height: '320px', width: '100%' }}
        >
          <TileLayer
            attribution='© OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <Marker position={patientLocation} icon={patientIcon}>
            <Popup>
              <strong>🏠 Patient Location</strong>
              <p style={{ fontSize: '11px', marginTop: '4px' }}>{address}</p>
            </Popup>
          </Marker>

          <Circle
            center={patientLocation}
            radius={500}
            pathOptions={{ color: 'red', fillColor: 'red', fillOpacity: 0.05 }}
          />

          {hospitals.map((h, idx) => (
            <Marker key={idx} position={[h.lat, h.lon]} icon={hospitalIcon}>
              <Popup>
                <strong>🏥 {h.name}</strong>
                <p style={{ fontSize: '11px' }}>Distance: {h.distance_km} km</p>
                {h.phone !== 'Not available' && (
                  <p style={{ fontSize: '11px' }}>📞 {h.phone}</p>
                )}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {hospitals.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '12px', color: '#4a6fa5', fontWeight: '600' }}>
            NEAREST HOSPITALS
          </div>
          {hospitals.map((h, idx) => (
            <div key={idx} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '12px', borderRadius: '10px',
              background: idx === 0 ? '#1e3a6e20' : '#131f38',
              border: `1px solid ${idx === 0 ? '#3b82f6' : '#1e2d4a'}`
            }}>
              <div>
                <div style={{ fontSize: '13px', color: 'white', fontWeight: '500' }}>
                  {idx === 0 && '⭐ '}{h.name}
                </div>
                {h.address && h.address !== 'Address not listed' && (
                  <div style={{ fontSize: '11px', color: '#4a6fa5', marginTop: '2px' }}>
                    {h.address}
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '12px' }}>
                <div style={{ fontSize: '14px', color: '#60a5fa', fontWeight: '700' }}>
                  {h.distance_km} km
                </div>
                {h.phone !== 'Not available' && (
                  <div style={{ fontSize: '11px', color: '#4a6fa5' }}>{h.phone}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {loading && (
        <div style={{ textAlign: 'center', color: '#4a6fa5', fontSize: '12px' }}>
          Finding nearby hospitals...
        </div>
      )}

      {!loading && hospitals.length === 0 && patientLocation && (
        <div style={{ textAlign: 'center', color: '#4a6fa5', fontSize: '12px' }}>
          No hospitals found within 10km of patient location
        </div>
      )}
    </div>
  )
}