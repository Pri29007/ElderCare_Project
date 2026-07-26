import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { hasError: false, error: null }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('Dashboard error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh', background: '#0a0f1e',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: '16px'
        }}>
          <div style={{ color: '#f87171', fontSize: '16px', fontWeight: '700' }}>
            Something went wrong
          </div>
          <div style={{ color: '#4a6fa5', fontSize: '12px', maxWidth: '400px', textAlign: 'center' }}>
            {this.state.error?.message}
          </div>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 20px', background: '#1d4ed8',
              border: 'none', borderRadius: '10px',
              color: 'white', cursor: 'pointer', fontSize: '14px'
            }}
          >
            Reload Dashboard
          </button>
        </div>
      )
    }
    return this.props.children
  }
}