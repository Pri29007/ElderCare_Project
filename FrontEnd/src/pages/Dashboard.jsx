import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { socket, connectSocket } from '../lib/socket'
import { supabase } from '../lib/supabase'
import { useAlertStore } from '../stores/alertStore'
import { useStreamStore } from '../stores/streamStore'
import { useVideoStream } from '../hooks/useVideoStream'
import HospitalMap from '../components/Map/HospitalMap'
import PatientForm from '../components/PatientForm'
import {
  Shield, Camera, CameraOff, Activity, AlertTriangle,
  Clock, Phone, CheckCircle, Eye, User,
  FileText, Bell, LayoutDashboard, MapPin, Pencil,
  Trash2, LogOut
} from 'lucide-react'

const BACKEND_URL = 'http://localhost:8000'

const urgencyColors = {
  critical: '#ef4444',
  high: '#f97316',
  low: '#eab308',
  none: '#64748b'
}

export default function Dashboard({ user }) {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('dashboard')

  const {
    addAlert, startEmergencyTimer, activeEmergency,
    timerSeconds, cancelEmergency, alerts,
    dispatchEmergency, dispatching, dispatchedEmergency
  } = useAlertStore()

  const { isStreaming, motionScore, isAnalyzing, lastAnalysis } = useStreamStore()
  const { videoRef, canvasRef, startStream, stopStream } = useVideoStream()

  const [patient, setPatient] = useState(null)
  const [patientLoading, setPatientLoading] = useState(true)
  const [patientError, setPatientError] = useState('')
  const [editing, setEditing] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [uploading, setUploading] = useState(false)

  const loadPatient = async () => {
    setPatientLoading(true)
    setPatientError('')
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser()
      if (!currentUser) throw new Error('Not signed in')

      const { data, error } = await supabase
        .from('patients')
        .select('*')
        .eq('id', currentUser.id)
        .maybeSingle()

      if (error) throw error
      if (!data) {
        setPatientError('NO_PATIENT_ROW')
        return
      }
      setPatient(data)
    } catch (err) {
      setPatientError(err.message)
    } finally {
      setPatientLoading(false)
    }
  }

  useEffect(() => {
    loadPatient()
  }, [])

  useEffect(() => {
    connectSocket('default')

    socket.on('distress_alert', (data) => {
      const alert = {
        ...data.result,
        session_id: data.session_id,
        timestamp: new Date().toISOString(),
        id: Date.now(),
        outcome: 'pending'
      }
      addAlert(alert)
      if (alert.urgency === 'critical' || alert.urgency === 'high' ||
          alert.distress_type === 'fall') {
        startEmergencyTimer(alert)
      }
    })

    socket.on('monitor_alert', (data) => {
      addAlert({
        ...data.result,
        routing: 'monitor',
        session_id: data.session_id,
        timestamp: new Date().toISOString(),
        id: Date.now(),
        outcome: 'pending'
      })
    })

    return () => {
      socket.off('distress_alert')
      socket.off('monitor_alert')
    }
  }, [])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  const handleReportUpload = async (e) => {
    const file = e.target.files[0]
    if (!file || !patient) return
    if (file.type !== 'application/pdf') {
      alert('Please upload a PDF file only')
      return
    }
    setUploading(true)
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser()
      const path = `${currentUser.id}/${Date.now()}_${file.name}`

      const { error: uploadError } = await supabase.storage
        .from('medical-reports')
        .upload(path, file, { contentType: 'application/pdf', upsert: true })
      if (uploadError) throw uploadError

      const { data: urlData } = supabase.storage
        .from('medical-reports')
        .getPublicUrl(path)

      const { data, error } = await supabase
        .from('patients')
        .update({
          medical_report_url: urlData.publicUrl,
          medical_report_name: file.name,
          medical_report_uploaded_at: new Date().toISOString()
        })
        .eq('id', patient.id)
        .select()
        .single()

      if (error) throw error
      setPatient(data)
      alert('Report uploaded successfully!')
    } catch (err) {
      alert(`Upload failed: ${err.message}`)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleEditSubmit = async (fields, reportFile) => {
    setSavingEdit(true)
    try {
      let reportUpdates = {}
      if (reportFile) {
        const path = `${patient.id}/${reportFile.name}`
        const { error: uploadError } = await supabase.storage
          .from('medical-reports')
          .upload(path, reportFile, { contentType: 'application/pdf', upsert: true })
        if (uploadError) throw uploadError
        const { data: urlData } = supabase.storage
          .from('medical-reports')
          .getPublicUrl(path)
        reportUpdates = {
          medical_report_url: urlData.publicUrl,
          medical_report_name: reportFile.name,
          medical_report_uploaded_at: new Date().toISOString()
        }
      }

      const { data, error } = await supabase
        .from('patients')
        .update({
          name: fields.name,
          phone: fields.phone,
          address: fields.address,
          blood_group: fields.blood_group,
          conditions: fields.conditions,
          mobility: fields.mobility,
          emergency_contact_1_name: fields.emergency_contact_1_name,
          emergency_contact_1_phone: fields.emergency_contact_1_phone,
          emergency_contact_1_email: fields.emergency_contact_1_email || null,
          emergency_contact_2_name: fields.emergency_contact_2_name || null,
          emergency_contact_2_phone: fields.emergency_contact_2_phone || null,
          emergency_contact_2_email: fields.emergency_contact_2_email || null,
          ...reportUpdates
        })
        .eq('id', patient.id)
        .select()
        .single()

      if (error) throw error
      setPatient(data)
      setEditing(false)
    } catch (err) {
      alert(`Save failed: ${err.message}`)
    } finally {
      setSavingEdit(false)
    }
  }

  const formatTime = (s) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'patient', label: 'Patient', icon: User },
    {
      id: 'alerts',
      label: `Alerts${alerts.length > 0 ? ` (${alerts.length})` : ''}`,
      icon: Bell
    }
  ]

  if (patientLoading) {
    return (
      <div style={{
        minHeight: '100vh', background: '#0a0f1e',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#4a6fa5', fontSize: '14px'
      }}>
        Loading dashboard...
      </div>
    )
  }

  if (patientError === 'NO_PATIENT_ROW') {
    return (
      <div style={{
        minHeight: '100vh', background: '#0a0f1e',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: 'column', gap: '16px', padding: '24px'
      }}>
        <div style={{ color: '#f87171', fontSize: '16px', fontWeight: '700' }}>
          Patient profile not found
        </div>
        <div style={{
          color: '#4a6fa5', fontSize: '13px',
          textAlign: 'center', maxWidth: '300px'
        }}>
          Your login works but patient details weren't saved during signup.
          Please sign out and sign up again.
        </div>
        <button
          onClick={handleLogout}
          style={{
            padding: '12px 24px', background: '#1d4ed8',
            border: 'none', borderRadius: '10px',
            color: 'white', cursor: 'pointer', fontSize: '14px', fontWeight: '600'
          }}
        >
          Sign Out & Try Again
        </button>
      </div>
    )
  }

  if (patientError) {
    return (
      <div style={{
        minHeight: '100vh', background: '#0a0f1e',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: 'column', gap: '12px', color: '#f87171'
      }}>
        <div>Error: {patientError}</div>
        <button
          onClick={loadPatient}
          style={{
            padding: '8px 16px', background: '#1d4ed8',
            border: 'none', borderRadius: '8px',
            color: 'white', cursor: 'pointer'
          }}
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#0a0f1e' }}>

      {/* Sidebar */}
      <div style={{
        width: '220px', background: '#0d1528',
        borderRight: '1px solid #1e2d4a',
        display: 'flex', flexDirection: 'column',
        padding: '24px 0', flexShrink: 0
      }}>
        {/* Logo */}
        <div style={{ padding: '0 20px 32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px', height: '36px',
              background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
              borderRadius: '10px',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Shield size={18} color="white" />
            </div>
            <div>
              <div style={{ fontWeight: '700', fontSize: '15px', color: 'white' }}>
                ElderCare
              </div>
              <div style={{ fontSize: '10px', color: '#4a6fa5' }}>AI Monitor</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '0 12px' }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setEditing(false) }}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
                padding: '10px 12px', borderRadius: '10px', border: 'none',
                cursor: 'pointer', marginBottom: '4px',
                fontSize: '13px', fontWeight: '500',
                background: activeTab === tab.id ? '#1e3a6e' : 'transparent',
                color: activeTab === tab.id ? '#60a5fa' : '#6b7fa3',
                transition: 'all 0.2s'
              }}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Patient pill */}
        {patient && (
          <div style={{ padding: '16px 12px 0', borderTop: '1px solid #1e2d4a' }}>
            <div style={{
              background: '#131f38', borderRadius: '12px',
              padding: '12px', border: '1px solid #1e2d4a'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{
                  width: '32px', height: '32px', borderRadius: '50%',
                  background: 'linear-gradient(135deg, #1d4ed8, #7c3aed)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '13px', fontWeight: '700', color: 'white'
                }}>
                  {patient.name?.[0] || '?'}
                </div>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: '600', color: 'white' }}>
                    {patient.name}
                  </div>
                  <div style={{ fontSize: '10px', color: '#4a6fa5' }}>
                    {patient.blood_group || '—'}
                  </div>
                </div>
              </div>
              <div style={{
                marginTop: '8px', display: 'flex',
                alignItems: 'center', gap: '6px'
              }}>
                <div style={{
                  width: '6px', height: '6px', borderRadius: '50%',
                  background: isStreaming ? '#22c55e' : '#64748b'
                }} />
                <span style={{
                  fontSize: '10px',
                  color: isStreaming ? '#22c55e' : '#64748b'
                }}>
                  {isStreaming ? 'Being Monitored' : 'Not Monitored'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Logout */}
        <button
          onClick={handleLogout}
          style={{
            margin: '12px',
            display: 'flex', alignItems: 'center', gap: '8px',
            padding: '10px 12px', borderRadius: '10px',
            border: '1px solid #1e2d4a', background: 'transparent',
            color: '#64748b', cursor: 'pointer',
            fontSize: '13px', fontWeight: '500'
          }}
        >
          <LogOut size={14} />
          Sign Out
        </button>
      </div>

      {/* Main content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Top bar */}
        <div style={{
          background: '#0d1528', borderBottom: '1px solid #1e2d4a',
          padding: '16px 24px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <h1 style={{ fontSize: '18px', fontWeight: '700', color: 'white' }}>
            {activeTab === 'dashboard' && 'Live Dashboard'}
            {activeTab === 'patient' && (editing ? 'Edit Patient Details' : 'Patient Profile')}
            {activeTab === 'alerts' && 'Alert History'}
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {alerts.filter(a =>
              a.urgency === 'high' || a.urgency === 'critical'
            ).length > 0 && (
              <div style={{
                background: '#7f1d1d', borderRadius: '20px', padding: '4px 12px',
                fontSize: '12px', color: '#fca5a5',
                display: 'flex', alignItems: 'center', gap: '6px'
              }}>
                <AlertTriangle size={12} />
                {alerts.filter(a =>
                  a.urgency === 'high' || a.urgency === 'critical'
                ).length} emergencies today
              </div>
            )}
            <div style={{ fontSize: '12px', color: '#4a6fa5' }}>
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'short', day: 'numeric', month: 'short'
              })}
            </div>
          </div>
        </div>

        {/* Page content */}
        <div style={{ flex: 1, overflow: 'auto', padding: '24px' }}>

          {/* ── DASHBOARD TAB ── */}
          {activeTab === 'dashboard' && (
            <div style={{ display: 'grid', gap: '20px' }}>

              {/* Active emergency banner */}
              {(activeEmergency || alerts.some(a => a.urgency === 'high' || a.urgency === 'critical' || a.distress_detected===true || a.distress_type==="fall")) && !dispatchEmergency && (
                <div style={{
                  background: 'linear-gradient(135deg, #450a0a, #7f1d1d)',
                  border: '1px solid #ef4444', borderRadius: '16px', padding: '20px'
                }}>
                  <div style={{
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'space-between', marginBottom: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        width: '40px', height: '40px', background: '#ef4444',
                        borderRadius: '50%',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}>
                        <AlertTriangle size={20} color="white" />
                      </div>
                      <div>
                        <div style={{ fontWeight: '700', fontSize: '16px', color: 'white' }}>
                          🚨 EMERGENCY DETECTED
                        </div>
                        <div style={{ fontSize: '12px', color: '#fca5a5' }}>
                          {(activeEmergency?.distress_type || 'distress')
                            .replace('_', ' ').toUpperCase()} •{' '}
                          {((activeEmergency?.confidence || 0) * 100).toFixed(0)}% confidence
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{
                        fontSize: '32px', fontWeight: '800',
                        fontFamily: 'monospace', color: 'white'
                      }}>
                        {formatTime(timerSeconds)}
                      </div>
                      <div style={{ fontSize: '11px', color: '#f87171' }}>
                        until auto-dispatch
                      </div>
                    </div>
                  </div>

                  <p style={{
                    fontSize: '13px', color: '#fecaca', marginBottom: '16px',
                    background: '#7f1d1d50', padding: '8px 12px', borderRadius: '8px'
                  }}>
                    {activeEmergency?.description || 'Distress detected'}
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <button
                      onClick={cancelEmergency}
                      style={{
                        padding: '12px', borderRadius: '12px',
                        border: '1px solid #374151', background: '#1f2937',
                        color: 'white', cursor: 'pointer', fontSize: '14px',
                        fontWeight: '600',
                        display: 'flex', alignItems: 'center',
                        justifyContent: 'center', gap: '8px'
                      }}
                    >
                      <CheckCircle size={16} color="#22c55e" />
                      I'm Safe — Cancel
                    </button>
                    <button
                      onClick={() => {
                        navigator.geolocation.getCurrentPosition(
                          (pos) => dispatchEmergency(
                            pos.coords.latitude,
                            pos.coords.longitude
                          ),
                          () => dispatchEmergency(28.7041, 77.1025)
                        )
                      }}
                      disabled={dispatching}
                      style={{
                        padding: '12px', borderRadius: '12px', border: 'none',
                        background: dispatching
                          ? '#7f1d1d'
                          : 'linear-gradient(135deg, #dc2626, #b91c1c)',
                        color: 'white',
                        cursor: dispatching ? 'not-allowed' : 'pointer',
                        fontSize: '14px', fontWeight: '600',
                        display: 'flex', alignItems: 'center',
                        justifyContent: 'center', gap: '8px'
                      }}
                    >
                      <Phone size={16} />
                      {dispatching ? 'Calling...' : 'Call Emergency Now'}
                    </button>
                  </div>
                </div>
              )}

              {/* Dispatched confirmation */}
              {dispatchedEmergency && (
                <div style={{
                  background: '#0d1f0d', border: '1px solid #22c55e',
                  borderRadius: '16px', padding: '20px'
                }}>
                  <div style={{
                    display: 'flex', alignItems: 'center',
                    gap: '12px', marginBottom: '12px'
                  }}>
                    <div style={{
                      width: '40px', height: '40px', background: '#16a34a',
                      borderRadius: '50%',
                      display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                      <Phone size={20} color="white" />
                    </div>
                    <div>
                      <div style={{
                        fontWeight: '700', fontSize: '16px', color: '#4ade80'
                      }}>
                        ✅ Emergency Services Called
                      </div>
                      <div style={{ fontSize: '12px', color: '#86efac' }}>
                        Dispatched at {dispatchedEmergency.dispatchedAt}
                      </div>
                    </div>
                  </div>
                  <p style={{
                    fontSize: '13px', color: '#86efac',
                    background: '#052e1650', padding: '8px 12px',
                    borderRadius: '8px', marginBottom: '12px'
                  }}>
                    SMS sent to emergency contacts. Hospital notified.
                    {dispatchedEmergency.address
                      ? ` Location: ${dispatchedEmergency.address}`
                      : ''}
                  </p>
                  <button
                    onClick={() =>
                      useAlertStore.setState({ dispatchedEmergency: null })
                    }
                    style={{
                      padding: '8px 16px', borderRadius: '10px',
                      border: '1px solid #166534', background: 'transparent',
                      color: '#4ade80', cursor: 'pointer', fontSize: '13px'
                    }}
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Main grid */}
              <div style={{
                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px'
              }}>

                {/* Camera feed */}
                <div style={{
                  background: '#0d1528', borderRadius: '16px',
                  border: '1px solid #1e2d4a', overflow: 'hidden'
                }}>
                  <div style={{
                    padding: '16px 20px', borderBottom: '1px solid #1e2d4a',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Camera size={16} color="#3b82f6" />
                      <span style={{
                        fontSize: '14px', fontWeight: '600', color: 'white'
                      }}>
                        Live Camera
                      </span>
                    </div>
                    {isStreaming && (
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: '6px',
                        background: '#7f1d1d', padding: '3px 10px', borderRadius: '20px'
                      }}>
                        <div style={{
                          width: '6px', height: '6px',
                          background: '#ef4444', borderRadius: '50%'
                        }} />
                        <span style={{
                          fontSize: '11px', color: '#fca5a5', fontWeight: '600'
                        }}>
                          LIVE
                        </span>
                      </div>
                    )}
                  </div>

                  <div style={{
                    position: 'relative', background: '#020810', aspectRatio: '16/9'
                  }}>
                    {!isStreaming && (
                      <div style={{
                        position: 'absolute', inset: 0,
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', gap: '12px'
                      }}>
                        <Eye size={40} color="#1e2d4a" />
                        <span style={{ color: '#2d4a7a', fontSize: '13px' }}>
                          Camera Offline
                        </span>
                      </div>
                    )}
                    <video
                      ref={videoRef}
                      autoPlay muted playsInline
                      style={{
                        width: '100%', height: '100%', objectFit: 'cover',
                        display: isStreaming ? 'block' : 'none'
                      }}
                    />
                    <canvas
                      ref={canvasRef}
                      width={640} height={480}
                      style={{ display: 'none' }}
                    />
                    {isStreaming && isAnalyzing && (
                      <div style={{
                        position: 'absolute', top: '12px', right: '12px',
                        background: '#78350f', border: '1px solid #f59e0b',
                        borderRadius: '8px', padding: '4px 10px',
                        fontSize: '11px', color: '#fcd34d'
                      }}>
                        🔍 Analyzing...
                      </div>
                    )}
                    {isStreaming && (
                      <div style={{
                        position: 'absolute', bottom: '12px', right: '12px',
                        background: 'rgba(0,0,0,0.7)', borderRadius: '8px',
                        padding: '4px 10px', fontSize: '11px', color: '#94a3b8'
                      }}>
                        Motion: {motionScore.toFixed(1)}
                      </div>
                    )}
                  </div>

                  <div style={{ padding: '16px', display: 'flex', gap: '10px' }}>
                    <button
                      onClick={startStream}
                      disabled={isStreaming}
                      style={{
                        flex: 1, padding: '10px', borderRadius: '10px', border: 'none',
                        background: isStreaming
                          ? '#1e2d4a'
                          : 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                        color: isStreaming ? '#4a6fa5' : 'white',
                        cursor: isStreaming ? 'not-allowed' : 'pointer',
                        fontSize: '13px', fontWeight: '600',
                        display: 'flex', alignItems: 'center',
                        justifyContent: 'center', gap: '6px'
                      }}
                    >
                      <Camera size={14} /> Start Monitoring
                    </button>
                    <button
                      onClick={stopStream}
                      disabled={!isStreaming}
                      style={{
                        flex: 1, padding: '10px', borderRadius: '10px', border: 'none',
                        background: !isStreaming ? '#1e2d4a' : '#7f1d1d',
                        color: !isStreaming ? '#4a6fa5' : '#fca5a5',
                        cursor: !isStreaming ? 'not-allowed' : 'pointer',
                        fontSize: '13px', fontWeight: '600',
                        display: 'flex', alignItems: 'center',
                        justifyContent: 'center', gap: '6px'
                      }}
                    >
                      <CameraOff size={14} /> Stop
                    </button>
                  </div>

                  {lastAnalysis && (
                    <div style={{
                      margin: '0 16px 16px', padding: '12px', borderRadius: '10px',
                      background: lastAnalysis.distress_detected ? '#450a0a' : '#052e16',
                      border: `1px solid ${lastAnalysis.distress_detected ? '#dc2626' : '#166534'}`
                    }}>
                      <div style={{
                        display: 'flex', alignItems: 'center',
                        gap: '6px', marginBottom: '4px'
                      }}>
                        <Activity
                          size={12}
                          color={lastAnalysis.distress_detected ? '#f87171' : '#4ade80'}
                        />
                        <span style={{
                          fontSize: '11px', fontWeight: '700',
                          color: lastAnalysis.distress_detected ? '#f87171' : '#4ade80'
                        }}>
                          {lastAnalysis.distress_detected ? '⚠️ DISTRESS' : '✅ ALL CLEAR'}
                        </span>
                        <span style={{
                          marginLeft: 'auto', fontSize: '11px', color: '#64748b'
                        }}>
                          {((lastAnalysis.confidence || 0) * 100).toFixed(0)}% confidence
                        </span>
                      </div>
                      <p style={{
                        fontSize: '11px', color: '#94a3b8', lineHeight: '1.4'
                      }}>
                        {lastAnalysis.description}
                      </p>
                    </div>
                  )}
                </div>

                {/* Right column */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                  {/* Patient summary */}
                  {patient && (
                    <div style={{
                      background: '#0d1528', borderRadius: '16px',
                      border: '1px solid #1e2d4a', padding: '20px'
                    }}>
                      <div style={{
                        display: 'flex', alignItems: 'center',
                        gap: '12px', marginBottom: '16px'
                      }}>
                        <div style={{
                          width: '48px', height: '48px', borderRadius: '50%',
                          background: 'linear-gradient(135deg, #1d4ed8, #7c3aed)',
                          display: 'flex', alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '20px', fontWeight: '800', color: 'white'
                        }}>
                          {patient.name?.[0] || '?'}
                        </div>
                        <div>
                          <div style={{
                            fontWeight: '700', fontSize: '16px', color: 'white'
                          }}>
                            {patient.name}
                          </div>
                          <div style={{ fontSize: '12px', color: '#4a6fa5' }}>
                            Blood: {patient.blood_group || '—'}
                          </div>
                        </div>
                        <div style={{
                          marginLeft: 'auto', background: '#052e16',
                          border: '1px solid #166534', borderRadius: '20px',
                          padding: '4px 12px', fontSize: '11px', color: '#4ade80'
                        }}>
                          Active
                        </div>
                      </div>
                      <div style={{
                        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'
                      }}>
                        {[
                          { label: 'Conditions', value: patient.conditions || 'None' },
                          { label: 'Mobility', value: patient.mobility || '—' },
                          {
                            label: 'Emergency Contact',
                            value: patient.emergency_contact_1_name || '—'
                          },
                          { label: 'Phone', value: patient.phone || '—' }
                        ].map(item => (
                          <div
                            key={item.label}
                            style={{
                              background: '#131f38', borderRadius: '10px', padding: '10px'
                            }}
                          >
                            <div style={{
                              fontSize: '10px', color: '#4a6fa5', marginBottom: '3px'
                            }}>
                              {item.label}
                            </div>
                            <div style={{
                              fontSize: '12px', color: '#cbd5e1', fontWeight: '500'
                            }}>
                              {item.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Stats */}
                  <div style={{
                    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px'
                  }}>
                    {[
                      { label: 'Total Alerts', value: alerts.length, color: '#3b82f6' },
                      {
                        label: 'Emergencies',
                        value: alerts.filter(a =>
                          a.urgency === 'high' || a.urgency === 'critical'
                        ).length,
                        color: '#ef4444'
                      },
                      {
                        label: 'Falls Today',
                        value: alerts.filter(a => a.distress_type === 'fall').length,
                        color: '#f97316'
                      },
                      {
                        label: 'Avg Confidence',
                        value: alerts.length > 0
                          ? `${(alerts.reduce((s, a) =>
                              s + (a.confidence || 0), 0
                            ) / alerts.length * 100).toFixed(0)}%`
                          : '—',
                        color: '#22c55e'
                      }
                    ].map(stat => (
                      <div
                        key={stat.label}
                        style={{
                          background: '#0d1528', borderRadius: '12px',
                          border: '1px solid #1e2d4a',
                          padding: '16px', textAlign: 'center'
                        }}
                      >
                        <div style={{
                          fontSize: '28px', fontWeight: '800', color: stat.color
                        }}>
                          {stat.value}
                        </div>
                        <div style={{
                          fontSize: '11px', color: '#4a6fa5', marginTop: '2px'
                        }}>
                          {stat.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Latest alert */}
                  {alerts.length > 0 && (
                    <div style={{
                      background: '#0d1528', borderRadius: '16px',
                      border: '1px solid #1e2d4a', padding: '16px'
                    }}>
                      <div style={{
                        fontSize: '12px', color: '#4a6fa5',
                        marginBottom: '10px', fontWeight: '600'
                      }}>
                        LATEST ALERT
                      </div>
                      <div style={{
                        background: '#131f38', borderRadius: '10px', padding: '12px',
                        borderLeft: `3px solid ${urgencyColors[alerts[0].urgency] || '#64748b'}`
                      }}>
                        <div style={{
                          display: 'flex', justifyContent: 'space-between',
                          marginBottom: '6px'
                        }}>
                          <span style={{
                            fontSize: '12px', fontWeight: '600',
                            color: 'white', textTransform: 'capitalize'
                          }}>
                            {alerts[0].distress_type?.replace('_', ' ')}
                          </span>
                          <span style={{ fontSize: '11px', color: '#4a6fa5' }}>
                            {new Date(alerts[0].timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <p style={{
                          fontSize: '11px', color: '#64748b', lineHeight: '1.4'
                        }}>
                          {alerts[0].description}
                        </p>
                        {alerts[0].outcome && alerts[0].outcome !== 'pending' && (
                          <div style={{
                            marginTop: '6px', display: 'inline-block',
                            padding: '2px 8px', borderRadius: '20px', fontSize: '10px',
                            fontWeight: '600',
                            background: alerts[0].outcome === 'patient_safe'
                              ? '#052e16' : '#450a0a',
                            color: alerts[0].outcome === 'patient_safe'
                              ? '#4ade80' : '#f87171',
                            border: `1px solid ${alerts[0].outcome === 'patient_safe'
                              ? '#166534' : '#dc2626'}`
                          }}>
                            {alerts[0].outcome === 'patient_safe'
                              ? '✅ Patient Safe'
                              : '🚨 Emergency Called'}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Hospital map */}
              {(dispatchedEmergency || alerts.some(a =>
                a.distress_type === 'fall' ||
                a.urgency === 'high' ||
                a.urgency === 'critical'
              )) && (
                <div style={{
                  background: '#0d1528', borderRadius: '16px',
                  border: '1px solid #dc2626', padding: '20px'
                }}>
                  <div style={{
                    display: 'flex', alignItems: 'center',
                    gap: '8px', marginBottom: '16px'
                  }}>
                    <MapPin size={16} color="#ef4444" />
                    <span style={{
                      fontSize: '14px', fontWeight: '600', color: 'white'
                    }}>
                      Nearby Hospitals
                    </span>
                  </div>
                  <HospitalMap />
                </div>
              )}
            </div>
          )}

          {/* ── PATIENT TAB ── */}
          {activeTab === 'patient' && (
            editing ? (
              <div style={{ maxWidth: '600px' }}>
                <PatientForm
                  mode="edit"
                  initialData={patient}
                  onSubmit={handleEditSubmit}
                  submitting={savingEdit}
                />
                <button
                  onClick={() => setEditing(false)}
                  style={{
                    marginTop: '12px', background: 'transparent',
                    border: '1px solid #1e2d4a', color: '#4a6fa5',
                    borderRadius: '10px', padding: '10px 16px',
                    fontSize: '13px', cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              patient && (
                <div style={{
                  display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px'
                }}>
                  {/* Patient info */}
                  <div style={{
                    background: '#0d1528', borderRadius: '16px',
                    border: '1px solid #1e2d4a', padding: '24px'
                  }}>
                    <div style={{
                      display: 'flex', alignItems: 'center',
                      justifyContent: 'space-between', marginBottom: '16px'
                    }}>
                      <h3 style={{
                        fontSize: '14px', fontWeight: '700', color: '#4a6fa5',
                        textTransform: 'uppercase', letterSpacing: '0.05em'
                      }}>
                        Patient Information
                      </h3>
                      <button
                        onClick={() => setEditing(true)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '6px',
                          background: '#131f38', border: '1px solid #1e2d4a',
                          color: '#60a5fa', borderRadius: '8px',
                          padding: '6px 12px', fontSize: '12px', cursor: 'pointer'
                        }}
                      >
                        <Pencil size={12} /> Edit Details
                      </button>
                    </div>
                    {[
                      ['Full Name', patient.name],
                      ['Blood Group', patient.blood_group],
                      ['Phone', patient.phone],
                      ['Address', patient.address],
                      ['Medical Conditions', patient.conditions || 'None recorded'],
                      ['Mobility', patient.mobility]
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        style={{
                          display: 'flex', justifyContent: 'space-between',
                          padding: '10px 0', borderBottom: '1px solid #1a2540'
                        }}
                      >
                        <span style={{ fontSize: '13px', color: '#4a6fa5' }}>
                          {label}
                        </span>
                        <span style={{
                          fontSize: '13px', color: 'white',
                          fontWeight: '500', textAlign: 'right', maxWidth: '55%'
                        }}>
                          {value || '—'}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Right column */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                    {/* Emergency contacts */}
                    <div style={{
                      background: '#0d1528', borderRadius: '16px',
                      border: '1px solid #1e2d4a', padding: '24px'
                    }}>
                      <h3 style={{
                        fontSize: '14px', fontWeight: '700', color: '#4a6fa5',
                        marginBottom: '16px', textTransform: 'uppercase'
                      }}>
                        Emergency Contacts
                      </h3>
                      {[
                        ['Contact 1', patient.emergency_contact_1_name,
                          patient.emergency_contact_1_phone],
                        ...(patient.emergency_contact_2_name
                          ? [['Contact 2', patient.emergency_contact_2_name,
                              patient.emergency_contact_2_phone]]
                          : [])
                      ].map(([label, name, phone]) => (
                        <div
                          key={label}
                          style={{
                            padding: '10px 0', borderBottom: '1px solid #1a2540'
                          }}
                        >
                          <div style={{
                            fontSize: '11px', color: '#4a6fa5', marginBottom: '2px'
                          }}>
                            {label}
                          </div>
                          <div style={{
                            fontSize: '13px', color: 'white', fontWeight: '500'
                          }}>
                            {name} — {phone}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Medical report */}
                    <div style={{
                      background: '#0d1528', borderRadius: '16px',
                      border: '1px solid #1e2d4a', padding: '24px'
                    }}>
                      <h3 style={{
                        fontSize: '14px', fontWeight: '700', color: '#4a6fa5',
                        marginBottom: '16px', textTransform: 'uppercase'
                      }}>
                        Medical Report
                      </h3>
                      {patient.medical_report_url ? (
                        <a
                          href={patient.medical_report_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: 'flex', alignItems: 'center', gap: '8px',
                            padding: '10px 12px', background: '#131f38',
                            borderRadius: '10px', border: '1px solid #1e2d4a',
                            color: '#60a5fa', fontSize: '13px',
                            textDecoration: 'none', marginBottom: '12px'
                          }}
                        >
                          <FileText size={14} />
                          {patient.medical_report_name}
                          <span style={{
                            marginLeft: 'auto', color: '#4a6fa5', fontSize: '11px'
                          }}>
                            {patient.medical_report_uploaded_at
                              ? new Date(patient.medical_report_uploaded_at)
                                  .toLocaleDateString()
                              : ''}
                          </span>
                        </a>
                      ) : (
                        <p style={{
                          color: '#2d4a7a', fontSize: '13px', marginBottom: '12px'
                        }}>
                          No report uploaded yet
                        </p>
                      )}
                      <label style={{
                        display: 'block', padding: '10px', borderRadius: '10px',
                        border: '1px dashed #1e2d4a', textAlign: 'center',
                        cursor: uploading ? 'not-allowed' : 'pointer',
                        color: '#4a6fa5', fontSize: '13px'
                      }}>
                        {uploading
                          ? 'Uploading...'
                          : patient.medical_report_url
                            ? '+ Upload Newer Report'
                            : '+ Upload PDF Report'}
                        <input
                          type="file"
                          accept=".pdf,application/pdf"
                          onChange={handleReportUpload}
                          disabled={uploading}
                          style={{ display: 'none' }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )
            )
          )}

          {/* ── ALERTS TAB ── */}
          {activeTab === 'alerts' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {alerts.length === 0 ? (
                <div style={{
                  textAlign: 'center', padding: '60px', color: '#2d4a7a'
                }}>
                  <Bell
                    size={48}
                    style={{ margin: '0 auto 12px', opacity: 0.3 }}
                  />
                  <p>No alerts recorded yet</p>
                  <p style={{ fontSize: '12px', marginTop: '8px', color: '#1e2d4a' }}>
                    Start monitoring to begin
                  </p>
                </div>
              ) : (
                alerts.map(alert => (
                  <div
                    key={alert.id}
                    style={{
                      background: '#0d1528', borderRadius: '14px', padding: '16px',
                      border: '1px solid #1e2d4a',
                      borderLeft: `4px solid ${urgencyColors[alert.urgency] || '#64748b'}`
                    }}
                  >
                    {/* Alert header */}
                    <div style={{
                      display: 'flex', alignItems: 'center',
                      gap: '10px', marginBottom: '8px'
                    }}>
                      <span style={{
                        background: (urgencyColors[alert.urgency] || '#64748b') + '30',
                        color: urgencyColors[alert.urgency] || '#64748b',
                        padding: '2px 10px', borderRadius: '20px',
                        fontSize: '11px', fontWeight: '700'
                      }}>
                        {alert.urgency?.toUpperCase() || 'UNKNOWN'}
                      </span>
                      <span style={{
                        fontSize: '13px', fontWeight: '600',
                        color: 'white', textTransform: 'capitalize'
                      }}>
                        {alert.distress_type?.replace('_', ' ') || 'Unknown'}
                      </span>
                      <span style={{
                        marginLeft: 'auto', fontSize: '12px', color: '#4a6fa5'
                      }}>
                        {new Date(alert.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    {/* Description */}
                    <p style={{
                      fontSize: '13px', color: '#94a3b8', lineHeight: '1.5'
                    }}>
                      {alert.description}
                    </p>

                    {/* Confidence bar */}
                    <div style={{
                      marginTop: '8px', display: 'flex',
                      alignItems: 'center', gap: '8px'
                    }}>
                      <div style={{
                        flex: 1, height: '3px',
                        background: '#1e2d4a', borderRadius: '3px'
                      }}>
                        <div style={{
                          width: `${(alert.confidence || 0) * 100}%`,
                          height: '100%', background: '#3b82f6', borderRadius: '3px'
                        }} />
                      </div>
                      <span style={{ fontSize: '11px', color: '#4a6fa5' }}>
                        {((alert.confidence || 0) * 100).toFixed(0)}% confidence
                      </span>
                    </div>

                    {/* Outcome badge */}
                    {alert.outcome && alert.outcome !== 'pending' && (
                      <div style={{
                        marginTop: '10px', display: 'inline-block',
                        padding: '4px 12px', borderRadius: '20px',
                        fontSize: '11px', fontWeight: '600',
                        background: alert.outcome === 'patient_safe'
                          ? '#052e16' : '#450a0a',
                        color: alert.outcome === 'patient_safe'
                          ? '#4ade80' : '#f87171',
                        border: `1px solid ${alert.outcome === 'patient_safe'
                          ? '#166534' : '#dc2626'}`
                      }}>
                        {alert.outcome === 'patient_safe'
                          ? '✅ False Alarm — Patient Safe'
                          : '🚨 Emergency Services Called'}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  )
}