import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { API_URL, parseResponseBody } from '../lib/api'

const AuthContext = createContext(null)

export const useAuth = () => useContext(AuthContext)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()

  const logout = useCallback((shouldRedirect = true) => {
    const redirect = typeof shouldRedirect === 'boolean' ? shouldRedirect : true
    localStorage.removeItem('token')
    setUser(null)
    if (redirect && location.pathname !== '/login') {
      navigate('/login', { replace: true })
    }
  }, [navigate, location.pathname])

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      setLoading(false)
      return undefined
    }

    let cancelled = false
    const controller = new AbortController()

    fetch(`${API_URL}/api/auth/me`, {
      headers: { 'x-auth-token': token },
      signal: controller.signal
    })
      .then(async (res) => {
        if (res.status === 401) {
          if (!cancelled) {
            localStorage.removeItem('token')
            setUser(null)
          }
          return null
        }
        if (!res.ok) return null
        const contentType = res.headers.get('content-type') || ''
        if (!contentType.includes('application/json')) return null
        return res.json()
      })
      .then((data) => {
        if (cancelled) return
        if (data && data._id) {
          setUser(data)
        }
      })
      .catch(() => {
        // Keep token intact on transient network errors or backend cold starts
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [])

  const apiFetch = useCallback(async (url, options = {}) => {
    const token = localStorage.getItem('token')
    const res = await fetch(`${API_URL}${url}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { 'x-auth-token': token }),
        ...options.headers
      }
    })
    const data = await parseResponseBody(res)
    if (res.status === 401) {
      logout()
      throw new Error('Session expired')
    }
    if (!res.ok) {
      const error = data.error || data.errors?.[0]?.msg || 'An error occurred'
      throw new Error(error)
    }
    return data
  }, [logout])

  const login = useCallback(async (email, password) => {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    })
    localStorage.setItem('token', data.token)
    setUser({ ...data.user, _id: data.user.id })
    return data
  }, [apiFetch])

  const register = useCallback(async (username, email, password) => {
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password })
    })
    localStorage.setItem('token', data.token)
    setUser({ ...data.user, _id: data.user.id })
    return data
  }, [apiFetch])

  const contextValue = useMemo(
    () => ({ user, login, register, logout, apiFetch, loading }),
    [user, login, register, logout, apiFetch, loading]
  )

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  )
}
