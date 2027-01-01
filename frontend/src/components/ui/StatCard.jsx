import Card from './Card.jsx'

function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  iconBg = 'bg-primary-soft',
  iconColor = 'text-primary',
}) {
  return (
    <Card className="p-4 transition hover:border-border-strong">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-text-muted">{label}</p>
          <p className="mt-1 text-2xl font-bold text-text">{value}</p>
          {subtitle && (
            <p className="mt-0.5 truncate text-[11px] text-text-muted">
              {subtitle}
            </p>
          )}
        </div>
        {Icon && (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconBg} ${iconColor}`}
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
    </Card>
  )
}

export default StatCard
