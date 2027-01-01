import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

function Input({
  label,
  id,
  type = 'text',
  icon: Icon,
  error = '',
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false)
  const isPassword = type === 'password'
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type

  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={id}
          className="mb-1 block text-xs font-medium text-text-secondary"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        )}
        <input
          id={id}
          type={inputType}
          className={`w-full rounded-lg border bg-surface py-2 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition ${
            Icon ? 'pl-9' : 'pl-3'
          } ${isPassword ? 'pr-9' : 'pr-3'} ${
            error
              ? 'border-danger focus:border-danger focus:ring-2 focus:ring-danger-soft'
              : 'border-border hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary-ring/60'
          }`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 flex w-9 cursor-pointer items-center justify-center text-text-muted transition hover:text-text"
          >
            {showPassword ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
    </div>
  )
}

export default Input
