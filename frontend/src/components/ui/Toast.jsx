import { createContext, useCallback, useContext, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

let nextId = 1

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (type, message, duration = 3000) => {
      const id = nextId++
      setToasts((prev) => [...prev, { id, type, message }])

      if (duration > 0) {
        setTimeout(() => removeToast(id), duration)
      }
    },
    [removeToast],
  )

  const toast = {
    success: (msg, duration) => showToast('success', msg, duration),
    error: (msg, duration) => showToast('error', msg, duration),
    info: (msg, duration) => showToast('info', msg, duration),
  }

  const styles = {
    success: {
      box: 'border-success-border bg-surface text-text',
      iconWrap: 'bg-success-soft text-success',
      Icon: CheckCircle2,
    },
    error: {
      box: 'border-danger-border bg-surface text-text',
      iconWrap: 'bg-danger-soft text-danger',
      Icon: AlertCircle,
    },
    info: {
      box: 'border-primary-ring bg-surface text-text',
      iconWrap: 'bg-primary-soft text-primary',
      Icon: Info,
    },
  }

  return (
    <ToastContext.Provider value={toast}>
      {children}

      {/* Bottom-right floating toast stack (zero layout shift) */}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-full max-w-xs flex-col gap-2">
        {toasts.map((item) => {
          const current = styles[item.type] || styles.info
          const Icon = current.Icon

          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border p-3 shadow-[0_10px_30px_rgba(17,24,39,0.12)] transition-all ${current.box}`}
            >
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${current.iconWrap}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <p className="flex-1 text-[13px] font-medium text-text">
                {item.message}
              </p>
              <button
                type="button"
                onClick={() => removeToast(item.id)}
                aria-label="Dismiss notification"
                className="cursor-pointer rounded-md p-1 text-text-muted transition hover:bg-surface-alt hover:text-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider')
  }
  return ctx
}
