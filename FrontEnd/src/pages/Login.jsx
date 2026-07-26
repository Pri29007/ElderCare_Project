import { useState } from 'react'
import { Shield } from 'lucide-react'
import { supabase } from '../lib/supabase'
import PatientForm from '../components/PatientForm'

export default function Login() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    setLoading(true)
    setError('')
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })
      if (error) throw error
      // Navigation handled automatically by onAuthStateChange in App.jsx
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSignup = async (fields, reportFile) => {
    setLoading(true)
    setError('')
    try {
      // 1. Create auth user
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: fields.email,
        password: fields.password
      })
      if (signUpError) throw signUpError
      if (!data.user) {
        setError('Check your email to confirm your account before signing in.')
        setLoading(false)
        return
      }
      const userId = data.user.id

      // 2. Upload medical report if provided
      let medical_report_url = null
      let medical_report_name = null
      if (reportFile) {
        const path = `${userId}/${reportFile.name}`
        const { error: uploadError } = await supabase.storage
          .from('medical-reports')
          .upload(path, reportFile, {
            contentType: 'application/pdf',
            upsert: true
          })
        if (uploadError) throw uploadError
        const { data: urlData } = supabase.storage
          .from('medical-reports')
          .getPublicUrl(path)
        medical_report_url = urlData.publicUrl
        medical_report_name = reportFile.name
      }

      // 3. Insert patient row
      const { error: insertError } = await supabase.from('patients').insert({
        id: userId,
        name: fields.name,
        email: fields.email,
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
        medical_report_url,
        medical_report_name,
        medical_report_uploaded_at: medical_report_url
          ? new Date().toISOString()
          : null
      })
      if (insertError) throw insertError

      // Navigation handled automatically by onAuthStateChange in App.jsx

    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0a0f1e',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px 16px'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '440px',
        maxHeight: '92vh',
        overflowY: 'auto',
        background: '#0d1528',
        borderRadius: '20px',
        border: '1px solid #1e2d4a',
        padding: '40px'
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{
            width: '56px', height: '56px', margin: '0 auto 16px',
            background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
            borderRadius: '16px', display: 'flex',
            alignItems: 'center', justifyContent: 'center'
          }}>
            <Shield size={28} color="white" />
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: '800', color: 'white' }}>
            ElderCare AI
          </h1>
          <p style={{ fontSize: '13px', color: '#4a6fa5', marginTop: '4px' }}>
            24/7 Safety Monitoring
          </p>
        </div>

        {/* Tab toggle */}
        <div style={{
          display: 'flex', background: '#131f38',
          borderRadius: '12px', padding: '4px', marginBottom: '24px'
        }}>
          {['login', 'signup'].map(m => (
            <button
              key={m}
              onClick={() => { setMode(m); setError('') }}
              style={{
                flex: 1, padding: '8px', borderRadius: '8px', border: 'none',
                background: mode === m ? '#1e3a6e' : 'transparent',
                color: mode === m ? '#60a5fa' : '#4a6fa5',
                fontSize: '13px', fontWeight: '600', cursor: 'pointer'
              }}
            >
              {m === 'login' ? 'Sign In' : 'Sign Up'}
            </button>
          ))}
        </div>

        {/* Login form */}
        {mode === 'login' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <input
              placeholder="Email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              style={{
                padding: '12px 14px', background: '#131f38',
                border: '1px solid #1e2d4a', borderRadius: '10px',
                color: 'white', fontSize: '13px', outline: 'none', width: '100%'
              }}
            />
            <input
              placeholder="Password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
              style={{
                padding: '12px 14px', background: '#131f38',
                border: '1px solid #1e2d4a', borderRadius: '10px',
                color: 'white', fontSize: '13px', outline: 'none', width: '100%'
              }}
            />

            {error && (
              <div style={{
                background: '#450a0a', border: '1px solid #dc2626',
                borderRadius: '8px', padding: '10px',
                fontSize: '12px', color: '#f87171'
              }}>
                {error}
              </div>
            )}

            <button
              onClick={handleLogin}
              disabled={loading}
              style={{
                padding: '12px', borderRadius: '12px', border: 'none',
                background: loading
                  ? '#1e2d4a'
                  : 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                color: 'white', fontSize: '14px', fontWeight: '700',
                cursor: loading ? 'not-allowed' : 'pointer', marginTop: '8px'
              }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            <p style={{
              textAlign: 'center', fontSize: '12px',
              color: '#2d4a7a', marginTop: '12px'
            }}>
              Family members share the same email and password.
            </p>
          </div>
        ) : (
          /* Signup form */
          <PatientForm
            mode="signup"
            onSubmit={handleSignup}
            submitting={loading}
            error={error}
          />
        )}
      </div>
    </div>
  )
}