import { createContext, useContext, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

const AuthContext = createContext(null)

export const useAuth = () => useContext(AuthContext)

export const API_URL = import.meta.env.VITE_API_URL || ''

const parseResponseBody = async (res) => {
  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    return res.json()
  }
  const text = await res.text()
  return { error: text || `Request failed (${res.status})` }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const logout = (shouldRedirect = true) => {
    const redirect = typeof shouldRedirect === 'boolean' ? shouldRedirect : true
    localStorage.removeItem('token')
    setUser(null)
    if (redirect && window.location.pathname !== '/login') {
      navigate('/login', { replace: true })
    }
  }

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      fetch(`${API_URL}/api/auth/me`, {
        headers: { 'x-auth-token': token }
      })
        .then(async res => {
          if (res.status === 401) {
            logout(false)
            return null
          }
          if (!res.ok) {
            return null
          }
          const contentType = res.headers.get('content-type') || ''
          if (!contentType.includes('application/json')) {
            return null
          }
          return res.json()
        })
        .then(data => {
          if (data && data._id) {
            setUser(data)
          } else {
            localStorage.removeItem('token')
          }
        })
        .catch(() => localStorage.removeItem('token'))
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const apiFetch = async (url, options = {}) => {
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
  }

  const login = async (email, password) => {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    })
    localStorage.setItem('token', data.token)
    setUser({ ...data.user, _id: data.user.id })
    return data
  }

  const register = async (username, email, password) => {
    const data = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password })
    })
    localStorage.setItem('token', data.token)
    setUser({ ...data.user, _id: data.user.id })
    return data
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout, apiFetch, loading }}>
      {children}
    </AuthContext.Provider>
  )
}
