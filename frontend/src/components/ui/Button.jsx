import { Loader2 } from 'lucide-react'

function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  loading = false,
  className = '',
  ...props
}) {
  const variants = {
    primary:
      'bg-primary text-white shadow-xs hover:bg-primary-hover focus:ring-2 focus:ring-primary-ring',
    secondary:
      'border border-border bg-surface text-text-secondary hover:bg-surface-alt hover:text-text focus:ring-2 focus:ring-surface-alt',
    danger:
      'border border-danger-border bg-surface text-danger hover:bg-danger-soft focus:ring-2 focus:ring-danger-soft',
    success:
      'bg-success text-white shadow-xs hover:bg-green-800 focus:ring-2 focus:ring-success-border',
    ghost:
      'bg-transparent text-text-muted hover:bg-surface-alt hover:text-text',
  }

  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs gap-1.5',
    md: 'px-3.5 py-2 text-[13px] gap-1.5',
    lg: 'px-4 py-2.5 text-sm gap-2',
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex cursor-pointer items-center justify-center rounded-lg font-medium outline-none transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${
        fullWidth ? 'w-full' : ''
      } ${sizes[size] || sizes.md} ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  )
}

export default Button
