import { useState, useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import ErrorBoundary from './components/ErrorBoundary'

const queryClient = new QueryClient()

function AppRoutes() {
  const [user, setUser] = useState(undefined)
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user || null)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const currentUser = session?.user || null
        setUser(currentUser)
        if (currentUser) {
          navigate('/dashboard')
        } else {
          navigate('/login')
        }
      }
    )
    return () => subscription.unsubscribe()
  }, [])

  if (user === undefined) {
    return (
      <div style={{
        minHeight: '100vh', background: '#0a0f1e',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#4a6fa5', fontSize: '14px'
      }}>
        Loading...
      </div>
    )
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/dashboard" replace /> : <Login />}
      />
      <Route
        path="/dashboard"
        element={
          user
            ? <ErrorBoundary><Dashboard user={user} /></ErrorBoundary>
            : <Navigate to="/login" replace />
        }
      />
      <Route
        path="*"
        element={<Navigate to={user ? "/dashboard" : "/login"} replace />}
      />
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  )
}