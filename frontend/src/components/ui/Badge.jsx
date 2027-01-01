function Badge({ children, variant = 'primary', dot = false, className = '' }) {
  const variants = {
    primary: 'bg-primary-soft text-primary border-primary-ring/60',
    success: 'bg-success-soft text-success border-success-border',
    danger: 'bg-danger-soft text-danger border-danger-border',
    warning: 'bg-warning-soft text-warning border-warning-border',
  }

  const dotColors = {
    primary: 'bg-primary',
    success: 'bg-success',
    danger: 'bg-danger',
    warning: 'bg-warning',
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
        variants[variant] || variants.primary
      } ${className}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${dotColors[variant] || dotColors.primary}`}
        />
      )}
      {children}
    </span>
  )
}

export default Badge
