export const LEAVE_STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

export const toDateKey = (dateStr) => (dateStr ? String(dateStr).slice(0, 10) : '')

export const formatLeaveDate = (dateStr) => {
  const key = toDateKey(dateStr)
  if (!key) return '-'
  return new Date(`${key}T00:00:00`).toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export const formatLeaveDateTime = (dateStr) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const calculateLeaveDays = (fromDate, toDate) => {
  if (!fromDate || !toDate || toDate < fromDate) return 0
  const start = new Date(`${toDateKey(fromDate)}T00:00:00`)
  const end = new Date(`${toDateKey(toDate)}T00:00:00`)
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
}

export const formatDaysLabel = (days) => {
  const value = Number(days || 0)
  return `${value} ${value === 1 ? 'day' : 'days'}`
}

export const getLeaveStatusMeta = (status) => {
  switch (String(status || '').toUpperCase()) {
    case 'APPROVED':
      return { label: 'Approved', variant: 'success' }
    case 'REJECTED':
      return { label: 'Rejected', variant: 'danger' }
    case 'CANCELLED':
      return { label: 'Cancelled', variant: 'primary' }
    default:
      return { label: 'Pending', variant: 'warning' }
  }
}
