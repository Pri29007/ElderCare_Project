import { useState } from 'react'
import { FileText } from 'lucide-react'

const inputStyle = {
  padding: '12px 14px', background: '#131f38', border: '1px solid #1e2d4a',
  borderRadius: '10px', color: 'white', fontSize: '13px', outline: 'none', width: '100%'
}
const labelStyle = { fontSize: '12px', color: '#4a6fa5', marginBottom: '6px', display: 'block', fontWeight: '600' }
const sectionTitle = {
  fontSize: '13px', fontWeight: '700', color: '#60a5fa', margin: '24px 0 12px',
  textTransform: 'uppercase', letterSpacing: '0.05em'
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const MOBILITY_OPTIONS = ['Independent', 'Needs Assistance', 'Wheelchair', 'Bedridden']

// mode: 'signup' | 'edit'
// initialData: pre-fill values for edit mode (a row from the patients table)
// onSubmit(fields, reportFile) -> called with the full field set and an optional new File
export default function PatientForm({ mode = 'signup', initialData = null, onSubmit, submitting, error }) {
  const [fields, setFields] = useState({
    name: initialData?.name || '',
    email: initialData?.email || '',
    phone: initialData?.phone || '',
    address: initialData?.address || '',
    blood_group: initialData?.blood_group || '',
    conditions: initialData?.conditions || '',
    mobility: initialData?.mobility || '',
    emergency_contact_1_name: initialData?.emergency_contact_1_name || '',
    emergency_contact_1_phone: initialData?.emergency_contact_1_phone || '',
    emergency_contact_1_email: initialData?.emergency_contact_1_email || '',
    emergency_contact_2_name: initialData?.emergency_contact_2_name || '',
    emergency_contact_2_phone: initialData?.emergency_contact_2_phone || '',
    emergency_contact_2_email: initialData?.emergency_contact_2_email || '',
    password: '',
    confirmPassword: ''
  })
  const [showContact2, setShowContact2] = useState(!!initialData?.emergency_contact_2_name)
  const [reportFile, setReportFile] = useState(null)

  const set = (key) => (e) => setFields(f => ({ ...f, [key]: e.target.value }))

  const handleSubmit = (e) => {
    e.preventDefault()
    if (mode === 'signup' && fields.password !== fields.confirmPassword) {
      alert("Passwords don't match")
      return
    }
    onSubmit(fields, reportFile)
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>

      <div style={sectionTitle}>Patient Details</div>
      <div><label style={labelStyle}>Patient Name *</label>
        <input required style={inputStyle} value={fields.name} onChange={set('name')} /></div>
      <div><label style={labelStyle}>Email *</label>
        <input required type="email" style={inputStyle} value={fields.email} onChange={set('email')} disabled={mode === 'edit'} /></div>
      <div><label style={labelStyle}>Phone Number *</label>
        <input required style={inputStyle} value={fields.phone} onChange={set('phone')} /></div>
      <div><label style={labelStyle}>Address *</label>
        <input required style={inputStyle} value={fields.address} onChange={set('address')} /></div>
      <div><label style={labelStyle}>Blood Group *</label>
        <select required style={inputStyle} value={fields.blood_group} onChange={set('blood_group')}>
          <option value="">Select blood group</option>
          {BLOOD_GROUPS.map(b => <option key={b} value={b}>{b}</option>)}
        </select></div>
      <div><label style={labelStyle}>Any Medical Conditions</label>
        <textarea style={{ ...inputStyle, minHeight: '60px', resize: 'vertical' }}
          placeholder="e.g. Diabetes, Hypertension" value={fields.conditions} onChange={set('conditions')} /></div>
      <div><label style={labelStyle}>Mobility Condition *</label>
        <select required style={inputStyle} value={fields.mobility} onChange={set('mobility')}>
          <option value="">Select mobility condition</option>
          {MOBILITY_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
        </select></div>
      <div>
        <label style={labelStyle}>
          {mode === 'edit' && initialData?.medical_report_name ? 'Replace Medical Report (PDF)' : 'Upload Latest Medical Report (PDF)'}
        </label>
        {mode === 'edit' && initialData?.medical_report_name && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#60a5fa', marginBottom: '6px' }}>
            <FileText size={13} /> Current: {initialData.medical_report_name}
          </div>
        )}
        <input type="file" accept="application/pdf" style={inputStyle}
          onChange={e => setReportFile(e.target.files[0] || null)} />
      </div>

      <div style={sectionTitle}>Emergency Contact</div>
      <div><label style={labelStyle}>Name *</label>
        <input required style={inputStyle} value={fields.emergency_contact_1_name} onChange={set('emergency_contact_1_name')} /></div>
      <div><label style={labelStyle}>Phone Number *</label>
        <input required style={inputStyle} value={fields.emergency_contact_1_phone} onChange={set('emergency_contact_1_phone')} /></div>
      <div><label style={labelStyle}>Email</label>
        <input type="email" style={inputStyle} value={fields.emergency_contact_1_email} onChange={set('emergency_contact_1_email')} /></div>

      {!showContact2 && (
        <button type="button" onClick={() => setShowContact2(true)} style={{
          alignSelf: 'flex-start', background: 'transparent', border: '1px dashed #1e2d4a',
          color: '#60a5fa', borderRadius: '10px', padding: '8px 12px', fontSize: '12px', cursor: 'pointer', marginTop: '6px'
        }}>+ Add second emergency contact (optional)</button>
      )}
      {showContact2 && (
        <>
          <div style={sectionTitle}>Emergency Contact 2 (Optional)</div>
          <div><label style={labelStyle}>Name</label>
            <input style={inputStyle} value={fields.emergency_contact_2_name} onChange={set('emergency_contact_2_name')} /></div>
          <div><label style={labelStyle}>Phone Number</label>
            <input style={inputStyle} value={fields.emergency_contact_2_phone} onChange={set('emergency_contact_2_phone')} /></div>
          <div><label style={labelStyle}>Email</label>
            <input type="email" style={inputStyle} value={fields.emergency_contact_2_email} onChange={set('emergency_contact_2_email')} /></div>
        </>
      )}

      {mode === 'signup' && (
        <>
          <div style={sectionTitle}>Account Password</div>
          <div><label style={labelStyle}>Password *</label>
            <input required type="password" style={inputStyle} value={fields.password} onChange={set('password')} /></div>
          <div><label style={labelStyle}>Confirm Password *</label>
            <input required type="password" style={inputStyle} value={fields.confirmPassword} onChange={set('confirmPassword')} /></div>
          <p style={{ fontSize: '11px', color: '#2d4a7a' }}>
            This one password is shared by the whole family to sign in to this dashboard.
          </p>
        </>
      )}

      {error && (
        <div style={{ background: '#450a0a', border: '1px solid #dc2626', borderRadius: '8px', padding: '10px', fontSize: '12px', color: '#f87171' }}>
          {error}
        </div>
      )}

      <button type="submit" disabled={submitting} style={{
        padding: '12px', borderRadius: '12px', border: 'none', marginTop: '10px',
        background: submitting ? '#1e2d4a' : 'linear-gradient(135deg, #2563eb, #1d4ed8)',
        color: 'white', fontSize: '14px', fontWeight: '700', cursor: submitting ? 'not-allowed' : 'pointer'
      }}>
        {submitting ? 'Please wait...' : mode === 'signup' ? 'Create Account' : 'Save Changes'}
      </button>
    </form>
  )
}