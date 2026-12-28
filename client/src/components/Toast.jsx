import { createContext, useContext, useState, useCallback, useRef, useMemo, useEffect } from 'react'
import { CheckIcon, XIcon } from './Icons'

const ToastContext = createContext(null)

export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)
  const timersRef = useRef(new Set())

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId))
      timers.clear()
    }
  }, [])

  const addToast = useCallback((message, type = 'success') => {
    idRef.current += 1
    const id = idRef.current
    setToasts((prev) => [...prev.slice(-3), { id, message, type }])
    const timerId = setTimeout(() => {
      timersRef.current.delete(timerId)
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, 3000)
    timersRef.current.add(timerId)
  }, [])

  const value = useMemo(() => ({
    success: (message) => addToast(message, 'success'),
    error: (message) => addToast(message, 'error')
  }), [addToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast ${toast.type === 'error' ? 'toast-error' : 'toast-success'}`}
          >
            {toast.type === 'error' ? <XIcon size={15} /> : <CheckIcon size={15} />}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
