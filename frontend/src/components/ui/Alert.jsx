import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react'

function Alert({ children, variant = 'danger', className = '' }) {
  const styles = {
    danger: {
      box: 'border-danger-border bg-danger-soft text-danger',
      Icon: AlertCircle,
    },
    success: {
      box: 'border-success-border bg-success-soft text-success',
      Icon: CheckCircle2,
    },
    warning: {
      box: 'border-warning-border bg-warning-soft text-warning',
      Icon: AlertTriangle,
    },
    info: {
      box: 'border-primary-ring bg-primary-soft text-primary',
      Icon: Info,
    },
  }

  const current = styles[variant] || styles.info
  const Icon = current.Icon

  return (
    <div
      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium ${current.box} ${className}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  )
}

export default Alert
