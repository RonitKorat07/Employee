import { useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  RotateCcw,
  Search,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { getData } from '../../common/apiService.js'
import { ROLES } from '../../common/roles.js'
import Alert from '../../components/ui/Alert.jsx'
import Badge from '../../components/ui/Badge.jsx'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Modal from '../../components/ui/Modal.jsx'
import Select from '../../components/ui/Select.jsx'
import { useToast } from '../../components/ui/Toast.jsx'

const MONTH_OPTIONS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
]

const DAILY_STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'PRESENT', label: 'Present' },
  { value: 'WORKING', label: 'Working' },
  { value: 'LUNCH', label: 'Lunch Break' },
  { value: 'BREAK', label: 'Short Break' },
  { value: 'HALF_DAY', label: 'Half Day' },
  { value: 'LEAVE', label: 'On Leave' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'MISSED_OUT', label: 'Missed Out' },
  { value: 'NOT_PUNCHED_IN', label: 'Not Punched In' },
  { value: 'HOLIDAY', label: 'Holiday' },
  { value: 'WEEK_OFF', label: 'Week Off' },
]

const STATUS_META = {
  WORKING: { label: 'Working', short: 'P', variant: 'success', dot: true, cell: 'bg-success-soft text-success' },
  LUNCH: { label: 'Lunch Break', short: 'P', variant: 'warning', dot: true, cell: 'bg-warning-soft text-warning' },
  BREAK: { label: 'Short Break', short: 'P', variant: 'warning', dot: true, cell: 'bg-warning-soft text-warning' },
  PRESENT: { label: 'Present', short: 'P', variant: 'success', dot: true, cell: 'bg-success-soft text-success' },
  HALF_DAY: { label: 'Half Day', short: 'HD', variant: 'warning', dot: true, cell: 'bg-warning-soft text-warning' },
  MISSED_OUT: { label: 'Missed Out', short: 'M', variant: 'danger', dot: true, cell: 'bg-danger-soft text-danger' },
  LEAVE: { label: 'On Leave', short: 'L', variant: 'primary', dot: true, cell: 'bg-primary-soft text-primary' },
  HOLIDAY: { label: 'Holiday', short: 'H', variant: 'primary', dot: false, cell: 'bg-primary-soft/60 text-primary' },
  WEEK_OFF: { label: 'Week Off', short: 'W', variant: 'warning', dot: false, cell: 'bg-surface-alt text-text-muted' },
  NOT_PUNCHED_IN: { label: 'Not Punched In', short: '-', variant: 'warning', dot: true, cell: 'bg-bg text-text-muted' },
  NOT_JOINED: { label: 'Not Joined', short: '-', variant: 'primary', dot: false, cell: 'bg-bg text-text-muted' },
  UPCOMING: { label: 'Upcoming', short: '', variant: 'primary', dot: false, cell: 'bg-bg/60 text-text-muted/50' },
  ABSENT: { label: 'Absent', short: 'A', variant: 'danger', dot: true, cell: 'bg-danger-soft/80 text-danger' },
}

const LOG_TYPE_META = {
  WORK: { label: 'Working', variant: 'success' },
  LUNCH: { label: 'Lunch Break', variant: 'warning' },
  BREAK: { label: 'Break', variant: 'primary' },
}

const parseSqlDateTime = (str) => {
  if (!str) return null
  const [datePart, timePart = '00:00:00'] = String(str).split('T')
  const [y, m, d] = datePart.split('-').map(Number)
  const [hh, mm, ss] = timePart.slice(0, 8).split(':').map(Number)
  return new Date(y, m - 1, d, hh || 0, mm || 0, ss || 0)
}

const formatTime = (str, withSeconds = false) => {
  const dt = parseSqlDateTime(str)
  if (!dt) return '-'
  return dt.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    hour12: true,
  })
}

const formatDateLabel = (dateStr) => {
  if (!dateStr) return '-'
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const formatDuration = (totalSeconds, showSeconds = false) => {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const hours = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  const pad = (n) => String(n).padStart(2, '0')
  return showSeconds
    ? `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`
    : `${pad(hours)}h ${pad(mins)}m`
}

const getInitials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U'

const getStatusMeta = (status) =>
  STATUS_META[status] || { label: status || '-', short: '-', variant: 'primary', dot: false, cell: 'bg-bg text-text-muted' }

const getLogTypeMeta = (logtype) =>
  LOG_TYPE_META[logtype] || { label: logtype || 'Working', variant: 'primary' }

const getTodayKey = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const escapeCsv = (val) => {
  const str = val === null || val === undefined ? '' : String(val)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

const downloadCsv = (filename, headers, rows) => {
  const content = [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\n')
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function AttendanceReport() {
  const toast = useToast()
  const now = new Date()
  const defaultMonth = now.getMonth() === 0 ? 12 : now.getMonth()
  const defaultYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()

  const [activeTab, setActiveTab] = useState('summary') // 'daily' | 'summary' | 'grid'
  const [departments, setDepartments] = useState([])
  const [allEmployees, setAllEmployees] = useState([])

  // Shared filters
  const [departmentId, setDepartmentId] = useState('all')
  const [userId, setUserId] = useState('all')
  const [search, setSearch] = useState('')

  // Daily filters
  const [selectedDate, setSelectedDate] = useState(getTodayKey())
  const [dailyStatus, setDailyStatus] = useState('all')
  const [dailyRows, setDailyRows] = useState([])

  // Monthly filters (defaults to previous completed month if today is Jan 1st so data shows immediately)
  const [selectedYear, setSelectedYear] = useState(defaultYear)
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth)
  const [maxPeriod, setMaxPeriod] = useState({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  })
  const [monthlyMeta, setMonthlyMeta] = useState(null)
  const [monthlyEmployees, setMonthlyEmployees] = useState([])

  const [loading, setLoading] = useState(true)
  const [detailTarget, setDetailTarget] = useState(null) // { name, email, departmentname, ...day }

  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const [deptRes, usersRes] = await Promise.all([
          getData(`${API_ENDPOINTS.DEPARTMENTS.LIST}?includeInactive=true`),
          getData(API_ENDPOINTS.USERS.LIST),
        ])
        setDepartments(deptRes.departments || [])
        const emps = (usersRes.users || []).filter(
          (u) => u.isactive !== false && String(u.rolename || '').toLowerCase() !== ROLES.HR,
        )
        setAllEmployees(emps)
      } catch (err) {
        toast.error(err.message)
      }
    }
    fetchMeta()
  }, [])

  const fetchDaily = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (selectedDate) params.set('date', selectedDate)
      if (departmentId !== 'all') params.set('departmentId', departmentId)
      if (userId !== 'all') params.set('userId', userId)
      if (search.trim()) params.set('search', search.trim())
      const data = await getData(`${API_ENDPOINTS.ATTENDANCE.HR_DAILY}?${params.toString()}`)
      setDailyRows(data.employees || [])
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  const fetchMonthly = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      params.set('year', String(selectedYear))
      params.set('month', String(selectedMonth))
      if (departmentId !== 'all') params.set('departmentId', departmentId)
      if (userId !== 'all') params.set('userId', userId)
      if (search.trim()) params.set('search', search.trim())
      const data = await getData(`${API_ENDPOINTS.ATTENDANCE.HR_MONTHLY}?${params.toString()}`)
      setMonthlyMeta(data.meta || null)
      setMonthlyEmployees(data.employees || [])
      if (data.meta?.todaydate) {
        const [sy, sm] = String(data.meta.todaydate).split('-').map(Number)
        if (sy && sm) setMaxPeriod({ year: sy, month: sm })
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === 'daily') {
        fetchDaily()
      } else {
        fetchMonthly()
      }
    }, 180)
    return () => clearTimeout(timer)
  }, [activeTab, selectedDate, selectedYear, selectedMonth, departmentId, userId, search])

  const departmentOptions = [
    { value: 'all', label: 'All departments' },
    { value: '-1', label: 'Unassigned' },
    ...departments.map((d) => ({
      value: String(d.id),
      label: d.isactive ? d.name : `${d.name} (Inactive)`,
    })),
  ]

  const filteredEmployeeDropdown = allEmployees.filter((u) => {
    if (departmentId === 'all') return true
    if (departmentId === '-1') return !u.departmentid
    return String(u.departmentid) === departmentId
  })

  const employeeOptions = [
    { value: 'all', label: 'All employees' },
    ...filteredEmployeeDropdown.map((u) => ({
      value: String(u.id),
      label: u.name,
      keywords: u.email || '',
    })),
  ]

  const handleDepartmentChange = (val) => {
    setDepartmentId(val)
    setUserId('all')
  }

  const yearOptions = []
  for (let y = Math.max(maxPeriod.year, selectedYear); y >= 2024; y--) {
    yearOptions.push({ value: String(y), label: String(y) })
  }

  const isAtCurrentMonth =
    selectedYear > maxPeriod.year ||
    (selectedYear === maxPeriod.year && selectedMonth >= maxPeriod.month)

  const goPrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedYear((y) => y - 1)
      setSelectedMonth(12)
    } else {
      setSelectedMonth((m) => m - 1)
    }
  }

  const goNextMonth = () => {
    if (isAtCurrentMonth) return
    if (selectedMonth === 12) {
      setSelectedYear((y) => y + 1)
      setSelectedMonth(1)
    } else {
      setSelectedMonth((m) => m + 1)
    }
  }

  const resetFilters = () => {
    setDepartmentId('all')
    setUserId('all')
    setSearch('')
    setDailyStatus('all')
  }

  const hasFilters =
    departmentId !== 'all' ||
    userId !== 'all' ||
    Boolean(search.trim()) ||
    (activeTab === 'daily' && dailyStatus !== 'all')

  const visibleDailyRows =
    dailyStatus === 'all'
      ? dailyRows
      : dailyRows.filter((r) => r.status === dailyStatus)

  const handleExport = () => {
    if (activeTab === 'daily') {
      if (visibleDailyRows.length === 0) return toast.error('No rows to export')
      downloadCsv(
        `attendance-daily-${selectedDate}.csv`,
        ['Employee', 'Email', 'Department', 'Date', 'Status', 'First In', 'Last Out', 'Work Time', 'Break Time'],
        visibleDailyRows.map((r) => [
          r.name,
          r.email,
          r.departmentname || 'Unassigned',
          r.attendancedate,
          getStatusMeta(r.status).label,
          formatTime(r.firstpunchin),
          formatTime(r.lastpunchout),
          formatDuration(r.completedseconds),
          formatDuration(r.breakseconds),
        ]),
      )
      return
    }

    if (monthlyEmployees.length === 0) return toast.error('No rows to export')
    const monthLabel = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`

    if (activeTab === 'summary') {
      downloadCsv(
        `attendance-summary-${monthLabel}.csv`,
        ['Employee', 'Email', 'Department', 'Present', 'Half Day', 'Absent', 'Leave', 'Holiday', 'Week Off', 'Missed Out', 'Total Work', 'Total Break', 'Avg/Day'],
        monthlyEmployees.map((e) => [
          e.name,
          e.email,
          e.departmentname || 'Unassigned',
          e.presentdays,
          e.halfdays,
          e.absentdays,
          e.leavedays,
          e.holidaydays,
          e.weekoffdays,
          e.missedoutdays,
          formatDuration(e.totalworkseconds),
          formatDuration(e.totalbreakseconds),
          formatDuration(e.avgworkseconds),
        ]),
      )
    } else {
      const daysInMonth = Number(monthlyMeta?.totaldaysinmonth || 31)
      const dayHeaders = Array.from({ length: daysInMonth }, (_, i) => String(i + 1))
      downloadCsv(
        `attendance-grid-${monthLabel}.csv`,
        ['Employee', 'Department', ...dayHeaders, 'Present', 'Absent', 'Leave'],
        monthlyEmployees.map((e) => {
          const dayMap = Object.fromEntries((e.days || []).map((d) => [d.daynumber, getStatusMeta(d.status).short]))
          return [
            e.name,
            e.departmentname || 'Unassigned',
            ...Array.from({ length: daysInMonth }, (_, i) => dayMap[i + 1] ?? ''),
            e.presentdays,
            e.absentdays,
            e.leavedays,
          ]
        }),
      )
    }
  }

  const totalDaysInMonth = Number(monthlyMeta?.totaldaysinmonth || 31)
  const dayNumbers = Array.from({ length: totalDaysInMonth }, (_, i) => i + 1)

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      {/* Header */}
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-text sm:text-xl">
            Attendance Report
          </h1>
          <p className="text-xs text-text-muted">
            Monitor daily check-ins, monthly employee summaries, and attendance grid.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={handleExport}
          className="self-start sm:self-auto"
        >
          <Download className="h-4 w-4" />
          <span>Export CSV</span>
        </Button>
      </div>

      {/* Main Card */}
      <Card className="flex flex-col p-0 lg:min-h-0 lg:flex-1">
        {/* Tabs + Period Picker */}
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-border p-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-1 self-start rounded-lg bg-bg p-1">
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'daily'
                  ? 'bg-surface text-primary shadow-xs'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Daily View
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'summary'
                  ? 'bg-surface text-primary shadow-xs'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Monthly Summary
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('grid')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'grid'
                  ? 'bg-surface text-primary shadow-xs'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Monthly Grid
            </button>
          </div>

          {activeTab === 'daily' ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                max={getTodayKey()}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-[38px] cursor-pointer rounded-lg border border-border bg-surface px-3 text-[13px] text-text outline-none transition hover:border-border-strong focus:border-primary focus:ring-2 focus:ring-primary-ring/60"
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setSelectedDate(getTodayKey())}
              >
                Today
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-text-secondary transition hover:bg-surface-alt hover:text-text"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <Select
                value={String(selectedMonth)}
                onChange={(v) => setSelectedMonth(Number(v))}
                options={MONTH_OPTIONS}
                searchable={false}
                className="w-36"
              />
              <Select
                value={String(selectedYear)}
                onChange={(v) => setSelectedYear(Number(v))}
                options={yearOptions}
                searchable={false}
                className="w-24"
              />
              <button
                type="button"
                disabled={isAtCurrentMonth}
                onClick={goNextMonth}
                aria-label="Next month"
                className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-text-secondary transition hover:bg-surface-alt hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Filters Row */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-bg/40 px-3 py-2.5">
          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search employee..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-[38px] w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-[13px] text-text placeholder:text-text-muted/70 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-ring/60"
            />
          </div>

          <Select
            value={departmentId}
            onChange={handleDepartmentChange}
            options={departmentOptions}
            className="w-full sm:w-48"
          />

          <Select
            value={userId}
            onChange={setUserId}
            options={employeeOptions}
            searchPlaceholder="Search employee..."
            className="w-full sm:w-44"
          />

          {activeTab === 'daily' && (
            <Select
              value={dailyStatus}
              onChange={setDailyStatus}
              options={DAILY_STATUS_OPTIONS}
              searchable={false}
              className="w-full sm:w-40"
            />
          )}

          {hasFilters && (
            <Button
              size="sm"
              variant="secondary"
              onClick={resetFilters}
              className="sm:ml-auto"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
          )}
        </div>

        {/* Legend for Monthly Grid */}
        {activeTab === 'grid' && !loading && monthlyEmployees.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-3 py-2 text-[11px] text-text-muted">
            <span className="font-semibold text-text-secondary">Legend:</span>
            <span className="rounded bg-success-soft px-1.5 py-0.5 font-semibold text-success">P Present</span>
            <span className="rounded bg-warning-soft px-1.5 py-0.5 font-semibold text-warning">HD Half Day</span>
            <span className="rounded bg-danger-soft px-1.5 py-0.5 font-semibold text-danger">A Absent</span>
            <span className="rounded bg-primary-soft px-1.5 py-0.5 font-semibold text-primary">L Leave</span>
            <span className="rounded bg-primary-soft/60 px-1.5 py-0.5 font-semibold text-primary">H Holiday</span>
            <span className="rounded bg-surface-alt px-1.5 py-0.5 font-semibold text-text-muted">W Week Off</span>
            <span className="rounded bg-danger-soft px-1.5 py-0.5 font-semibold text-danger">M Missed Out</span>
          </div>
        )}

        {/* Body Content */}
        {loading ? (
          <div className="px-4 py-10 text-center text-[13px] text-text-muted">
            Loading attendance report...
          </div>
        ) : activeTab === 'daily' ? (
          visibleDailyRows.length === 0 ? (
            <div className="px-4 py-10 text-center text-[13px] text-text-muted">
              No attendance records match the selected filters.
            </div>
          ) : (
            <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                  <tr>
                    <th className="px-4 py-2.5">Employee</th>
                    <th className="px-4 py-2.5">Department</th>
                    <th className="px-4 py-2.5">First In</th>
                    <th className="px-4 py-2.5">Last Out</th>
                    <th className="px-4 py-2.5">Work Time</th>
                    <th className="px-4 py-2.5">Break Time</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleDailyRows.map((row) => {
                    const meta = getStatusMeta(row.status)
                    return (
                      <tr
                        key={row.userid}
                        onClick={() => setDetailTarget(row)}
                        className="cursor-pointer transition hover:bg-bg/70"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">
                              {getInitials(row.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-text">
                                {row.name}
                              </p>
                              <p className="truncate text-[11px] text-text-muted">
                                {row.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          {row.departmentname ? (
                            <Badge variant="primary">{row.departmentname}</Badge>
                          ) : (
                            <span className="text-xs italic text-text-muted">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                          {formatTime(row.firstpunchin)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                          {row.hasopen ? (
                            <span
                              className={`text-xs italic ${
                                row.attendancedate === row.todaydate
                                  ? 'text-success'
                                  : 'text-danger'
                              }`}
                            >
                              {row.attendancedate === row.todaydate
                                ? 'Active'
                                : 'Missed'}
                            </span>
                          ) : (
                            formatTime(row.lastpunchout)
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text">
                          {row.logcount > 0
                            ? formatDuration(row.completedseconds)
                            : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                          {row.breakseconds > 0
                            ? formatDuration(row.breakseconds)
                            : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <Badge dot={meta.dot} variant={meta.variant}>
                            {meta.label}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setDetailTarget(row)
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-text-secondary transition hover:bg-primary-soft hover:text-primary"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : monthlyEmployees.length === 0 ? (
          <div className="px-4 py-10 text-center text-[13px] text-text-muted">
            No employees match the selected filters.
          </div>
        ) : activeTab === 'summary' ? (
          <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Department</th>
                  <th className="px-3 py-2.5 text-center">Present</th>
                  <th className="px-3 py-2.5 text-center">Half</th>
                  <th className="px-3 py-2.5 text-center">Leave</th>
                  <th className="px-3 py-2.5 text-center">Absent</th>
                  <th className="px-3 py-2.5 text-center">Missed</th>
                  <th className="px-4 py-2.5 text-right">Work Hours</th>
                  <th className="px-4 py-2.5 text-right">Break</th>
                  <th className="px-4 py-2.5 text-right">Avg / Day</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {monthlyEmployees.map((emp) => (
                  <tr
                    key={emp.userid}
                    onClick={() => {
                      setUserId(String(emp.userid))
                      setActiveTab('grid')
                    }}
                    className="cursor-pointer transition hover:bg-bg/70"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">
                          {getInitials(emp.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-text">
                            {emp.name}
                          </p>
                          <p className="truncate text-[11px] text-text-muted">
                            {emp.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {emp.departmentname ? (
                        <Badge variant="primary">{emp.departmentname}</Badge>
                      ) : (
                        <span className="text-xs italic text-text-muted">
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center font-semibold text-success">
                      {emp.presentdays}
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-warning">
                      {emp.halfdays}
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-primary">
                      {emp.leavedays}
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-danger">
                      {emp.absentdays}
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-danger">
                      {emp.missedoutdays > 0 ? emp.missedoutdays : '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-text">
                      {formatDuration(emp.totalworkseconds)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right text-text-muted">
                      {formatDuration(emp.totalbreakseconds)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right text-text-secondary">
                      {formatDuration(emp.avgworkseconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-20 border-b border-border bg-bg font-semibold text-text-muted">
                <tr>
                  <th className="sticky left-0 z-30 min-w-[180px] border-r border-border bg-bg px-3 py-2">
                    Employee
                  </th>
                  {dayNumbers.map((d) => (
                    <th
                      key={d}
                      className="min-w-[30px] border-r border-border/50 px-1 py-2 text-center text-[11px]"
                    >
                      {d}
                    </th>
                  ))}
                  <th className="px-2 py-2 text-center text-success">P</th>
                  <th className="px-2 py-2 text-center text-danger">A</th>
                  <th className="px-2 py-2 text-center text-primary">L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {monthlyEmployees.map((emp) => {
                  const dayMap = new Map(
                    (emp.days || []).map((d) => [d.daynumber, d]),
                  )
                  return (
                    <tr key={emp.userid} className="hover:bg-bg/40">
                      <td className="sticky left-0 z-10 border-r border-border bg-surface px-3 py-2">
                        <p className="truncate font-semibold text-text">
                          {emp.name}
                        </p>
                        <p className="truncate text-[10px] text-text-muted">
                          {emp.departmentname || 'Unassigned'}
                        </p>
                      </td>
                      {dayNumbers.map((d) => {
                        const cell = dayMap.get(d)
                        const meta = getStatusMeta(cell?.status)
                        return (
                          <td
                            key={d}
                            className="border-r border-border/40 p-0.5 text-center"
                          >
                            {cell ? (
                              <button
                                type="button"
                                title={`${emp.name} • ${cell.attendancedate} • ${meta.label}`}
                                onClick={() =>
                                  setDetailTarget({
                                    ...cell,
                                    name: emp.name,
                                    email: emp.email,
                                    departmentname: emp.departmentname,
                                    todaydate: monthlyMeta?.todaydate,
                                  })
                                }
                                className={`flex h-7 w-full min-w-[26px] cursor-pointer items-center justify-center rounded text-[10px] font-bold transition hover:ring-1 hover:ring-primary ${meta.cell}`}
                              >
                                {meta.short}
                              </button>
                            ) : (
                              <span className="text-text-muted">-</span>
                            )}
                          </td>
                        )
                      })}
                      <td className="px-2 py-2 text-center font-bold text-success">
                        {emp.presentdays}
                      </td>
                      <td className="px-2 py-2 text-center font-bold text-danger">
                        {emp.absentdays}
                      </td>
                      <td className="px-2 py-2 text-center font-bold text-primary">
                        {emp.leavedays}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Day Detail Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        maxWidth="max-w-lg"
        title={
          detailTarget
            ? `${detailTarget.name} — ${formatDateLabel(detailTarget.attendancedate)}`
            : ''
        }
        subtitle={
          detailTarget
            ? `${detailTarget.departmentname || 'Unassigned'} • ${detailTarget.dayname || ''}`
            : ''
        }
      >
        {detailTarget && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-bg p-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-text-muted">Status:</span>
                <Badge
                  dot={getStatusMeta(detailTarget.status).dot}
                  variant={getStatusMeta(detailTarget.status).variant}
                >
                  {getStatusMeta(detailTarget.status).label}
                </Badge>
              </div>
              <div className="text-xs text-text-secondary">
                Work:{' '}
                <strong className="text-text">
                  {detailTarget.logcount > 0
                    ? formatDuration(detailTarget.completedseconds)
                    : '00h 00m'}
                </strong>{' '}
                • Break:{' '}
                <strong className="text-text">
                  {formatDuration(detailTarget.breakseconds || 0)}
                </strong>
              </div>
            </div>

            {detailTarget.holidaytitle && (
              <Alert variant="warning">
                <strong>{detailTarget.holidaytype || 'Company'} Holiday:</strong>{' '}
                {detailTarget.holidaytitle}
              </Alert>
            )}

            {detailTarget.leavetypename && (
              <Alert variant="primary">
                <div>
                  <strong>Approved Leave:</strong> {detailTarget.leavetypename}
                  {detailTarget.leavereason ? ` — ${detailTarget.leavereason}` : ''}
                </div>
                {detailTarget.leavehrreason && (
                  <p className="mt-1 text-xs opacity-90">
                    HR Remark: {detailTarget.leavehrreason}
                  </p>
                )}
              </Alert>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold text-text-muted">
                Attendance Logs ({detailTarget.logs?.length || 0})
              </p>
              {!detailTarget.logs || detailTarget.logs.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border bg-bg px-3 py-5 text-center text-xs text-text-muted">
                  No check-in / check-out logs recorded on this date.
                </p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-bg font-semibold text-text-muted">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2">Check In</th>
                        <th className="px-3 py-2">Check Out</th>
                        <th className="px-3 py-2 text-right">Duration</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {detailTarget.logs.map((log, i) => {
                        const typeMeta = getLogTypeMeta(log.logtype)
                        const isTodayCell =
                          detailTarget.attendancedate === detailTarget.todaydate
                        return (
                          <tr key={log.id}>
                            <td className="px-3 py-2 text-text-muted">{i + 1}</td>
                            <td className="whitespace-nowrap px-3 py-2">
                              <Badge variant={typeMeta.variant}>
                                {typeMeta.label}
                              </Badge>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 font-medium text-text">
                              {formatTime(log.punchin, true)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-text-secondary">
                              {log.punchout ? (
                                formatTime(log.punchout, true)
                              ) : (
                                <span
                                  className={
                                    isTodayCell
                                      ? 'italic text-success'
                                      : 'italic text-danger'
                                  }
                                >
                                  {isTodayCell ? 'Running...' : 'Missed Punch Out'}
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-right font-mono font-semibold text-text-secondary">
                              {log.punchout
                                ? formatDuration(
                                    Number(log.durationseconds || 0),
                                    true,
                                  )
                                : '-'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <Button variant="secondary" onClick={() => setDetailTarget(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default AttendanceReport
