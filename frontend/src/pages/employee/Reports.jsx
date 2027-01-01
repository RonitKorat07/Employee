import { useEffect, useState } from 'react'
import {
  CalendarCheck,
  CalendarOff,
  CalendarX,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Eye,
  FileBarChart2,
  Timer,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { getData } from '../../common/apiService.js'
import { getLeaveStatusMeta } from '../../common/leaveUtils.js'
import Alert from '../../components/ui/Alert.jsx'
import Badge from '../../components/ui/Badge.jsx'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Modal from '../../components/ui/Modal.jsx'
import Select from '../../components/ui/Select.jsx'
import StatCard from '../../components/ui/StatCard.jsx'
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

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'PRESENT', label: 'Present' },
  { value: 'HALF_DAY', label: 'Half Day' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'LEAVE', label: 'On Leave' },
  { value: 'HOLIDAY', label: 'Holiday' },
  { value: 'WEEK_OFF', label: 'Week Off' },
  { value: 'MISSED_OUT', label: 'Missed Out' },
]

const LOG_TYPE_FILTER_OPTIONS = [
  { value: 'all', label: 'All types' },
  { value: 'WORK', label: 'Working' },
  { value: 'LUNCH', label: 'Lunch Break' },
  { value: 'BREAK', label: 'Break' },
]

const STATUS_META = {
  WORKING: { label: 'Working', variant: 'success', dot: true },
  LUNCH: { label: 'Lunch Break', variant: 'warning', dot: true },
  BREAK: { label: 'Short Break', variant: 'warning', dot: true },
  PRESENT: { label: 'Present', variant: 'success', dot: true },
  HALF_DAY: { label: 'Half Day', variant: 'warning', dot: true },
  MISSED_OUT: { label: 'Missed Out', variant: 'danger', dot: true },
  LEAVE: { label: 'On Leave', variant: 'primary', dot: true },
  HOLIDAY: { label: 'Holiday', variant: 'primary', dot: false },
  WEEK_OFF: { label: 'Week Off', variant: 'warning', dot: false },
  NOT_PUNCHED_IN: { label: 'Not Punched In', variant: 'warning', dot: true },
  NOT_JOINED: { label: 'Not Joined', variant: 'primary', dot: false },
  UPCOMING: { label: 'Upcoming', variant: 'primary', dot: false },
  ABSENT: { label: 'Absent', variant: 'danger', dot: true },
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
  if (showSeconds) {
    return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`
  }
  return `${pad(hours)}h ${pad(mins)}m`
}

const getStatusMeta = (status) =>
  STATUS_META[status] || { label: status || '-', variant: 'primary', dot: false }

const getLogTypeMeta = (logtype) =>
  LOG_TYPE_META[logtype] || { label: logtype || 'Working', variant: 'primary' }

function Reports() {
  const toast = useToast()
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1

  const [selectedYear, setSelectedYear] = useState(currentYear)
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [maxPeriod, setMaxPeriod] = useState({
    year: currentYear,
    month: currentMonth,
  })

  const [summary, setSummary] = useState(null)
  const [days, setDays] = useState([])
  const [logs, setLogs] = useState([])
  const [leaves, setLeaves] = useState([])
  const [loading, setLoading] = useState(true)

  const [activeTab, setActiveTab] = useState('daily') // 'daily' | 'logs' | 'leaves'
  const [statusFilter, setStatusFilter] = useState('all')
  const [logTypeFilter, setLogTypeFilter] = useState('all')
  const [selectedDay, setSelectedDay] = useState(null)

  const yearOptions = []
  for (let y = Math.max(maxPeriod.year, selectedYear); y >= 2024; y--) {
    yearOptions.push({ value: String(y), label: String(y) })
  }

  const fetchReport = async (year, month) => {
    try {
      setLoading(true)
      const data = await getData(
        `${API_ENDPOINTS.ATTENDANCE.MONTHLY_REPORT}?year=${year}&month=${month}`,
      )
      setSummary(data.summary || null)
      setDays(data.days || [])
      setLogs(data.logs || [])
      setLeaves(data.leaves || [])

      // Sync upper bound with SQL Server date so future months stay disabled accurately
      if (data.summary?.todaydate) {
        const [sy, sm] = String(data.summary.todaydate).split('-').map(Number)
        if (sy && sm) setMaxPeriod({ year: sy, month: sm })
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReport(selectedYear, selectedMonth)
  }, [selectedYear, selectedMonth])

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

  const filteredDays =
    statusFilter === 'all'
      ? days
      : days.filter((d) => d.status === statusFilter)

  const filteredLogs =
    logTypeFilter === 'all'
      ? logs
      : logs.filter((l) => l.logtype === logTypeFilter)

  const approvedLeaves = leaves.filter((l) => l.status === 'APPROVED')

  return (
    <div className="flex flex-col gap-4 lg:h-full lg:min-h-0">
      {/* Header + Month Selector */}
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-text sm:text-xl">Reports</h1>
          <p className="text-xs text-text-muted">
            Monthly attendance report, working &amp; break logs, and leave summary.
          </p>
        </div>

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
            onChange={(val) => setSelectedMonth(Number(val))}
            options={MONTH_OPTIONS}
            searchable={false}
            className="w-36"
          />

          <Select
            value={String(selectedYear)}
            onChange={(val) => setSelectedYear(Number(val))}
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
      </div>

      {/* Summary KPI Cards */}
      <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Present days"
          value={loading ? '...' : summary?.presentdays ?? 0}
          subtitle={`${summary?.halfdays ?? 0} half day(s)`}
          icon={CalendarCheck}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Working hours"
          value={loading ? '...' : formatDuration(summary?.totalworkseconds || 0)}
          subtitle={`Avg ${formatDuration(summary?.avgworkseconds || 0)}/day`}
          icon={Timer}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Break time"
          value={loading ? '...' : formatDuration(summary?.totalbreakseconds || 0)}
          subtitle="Lunch & short breaks"
          icon={Coffee}
          iconBg="bg-warning-soft"
          iconColor="text-warning"
        />
        <StatCard
          label="Leaves taken"
          value={loading ? '...' : summary?.leavedays ?? 0}
          subtitle={`${approvedLeaves.length} approved req(s)`}
          icon={CalendarOff}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Absent days"
          value={loading ? '...' : summary?.absentdays ?? 0}
          subtitle={`${summary?.missedoutdays ?? 0} missed punch-out`}
          icon={CalendarX}
          iconBg="bg-danger-soft"
          iconColor="text-danger"
        />
      </div>

      {/* Secondary Count Strip */}
      {!loading && summary && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-border bg-surface px-2.5 py-1 text-text-secondary">
            Month: <strong className="text-text">{summary.monthname} {summary.year}</strong>
          </span>
          <span className="rounded-lg border border-border bg-surface px-2.5 py-1 text-text-secondary">
            Holidays: <strong className="text-text">{summary.holidaydays}</strong>
          </span>
          <span className="rounded-lg border border-border bg-surface px-2.5 py-1 text-text-secondary">
            Week Offs: <strong className="text-text">{summary.weekoffdays}</strong>
          </span>
          <span className="rounded-lg border border-border bg-surface px-2.5 py-1 text-text-secondary">
            Total Logs: <strong className="text-text">{logs.length}</strong>
          </span>
          {Number(summary.missedoutdays || 0) > 0 && (
            <Badge dot variant="danger">
              {summary.missedoutdays} Missed Punch Out
            </Badge>
          )}
        </div>
      )}

      {/* Main Card with Tabs */}
      <Card className="flex flex-col p-0 lg:min-h-0 lg:flex-1">
        <div className="flex shrink-0 flex-col gap-2.5 border-b border-border px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-bg p-1">
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'daily'
                  ? 'bg-surface text-primary shadow-xs'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Daily Report ({days.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'logs'
                  ? 'bg-surface text-primary shadow-xs'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Attendance Logs ({logs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('leaves')}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'leaves'
                  ? 'bg-surface text-primary shadow-xs'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Leaves ({leaves.length})
            </button>
          </div>

          {/* Per-tab Filter */}
          {activeTab === 'daily' && (
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_FILTER_OPTIONS}
              searchable={false}
              className="w-full sm:w-40"
            />
          )}
          {activeTab === 'logs' && (
            <Select
              value={logTypeFilter}
              onChange={setLogTypeFilter}
              options={LOG_TYPE_FILTER_OPTIONS}
              searchable={false}
              className="w-full sm:w-40"
            />
          )}
        </div>

        {loading ? (
          <div className="px-4 py-10 text-center text-[13px] text-text-muted">
            Loading monthly report...
          </div>
        ) : activeTab === 'daily' ? (
          filteredDays.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
              <FileBarChart2 className="h-5 w-5 text-text-muted" />
              <p className="mt-2 text-[13px] font-semibold text-text">
                No days match this filter
              </p>
              <p className="mt-0.5 text-xs text-text-muted">
                Change the status filter to view other days of the month.
              </p>
            </div>
          ) : (
            <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Day</th>
                    <th className="px-4 py-2.5">First In</th>
                    <th className="px-4 py-2.5">Last Out</th>
                    <th className="px-4 py-2.5">Work Time</th>
                    <th className="px-4 py-2.5">Break Time</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredDays.map((day) => {
                    const meta = getStatusMeta(day.status)
                    const isTodayRow = Boolean(day.istoday)
                    return (
                      <tr
                        key={day.attendancedate}
                        onClick={() => setSelectedDay(day)}
                        className={`cursor-pointer transition ${
                          isTodayRow
                            ? 'bg-primary-soft/25 hover:bg-primary-soft/45'
                            : day.isfuture
                              ? 'bg-bg/40 text-text-muted hover:bg-bg/70'
                              : 'hover:bg-bg/70'
                        }`}
                      >
                        <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-text">
                          {formatDateLabel(day.attendancedate)}
                          {isTodayRow && (
                            <span className="ml-1.5 text-[11px] font-normal text-primary">
                              (Today)
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                          {day.dayname}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                          {formatTime(day.firstpunchin)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                          {day.hasopen ? (
                            <span
                              className={`text-xs italic ${
                                isTodayRow ? 'text-success' : 'text-danger'
                              }`}
                            >
                              {isTodayRow ? 'Active' : 'Missed'}
                            </span>
                          ) : (
                            formatTime(day.lastpunchout)
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text">
                          {day.logcount > 0
                            ? formatDuration(day.completedseconds)
                            : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                          {day.breakseconds > 0
                            ? formatDuration(day.breakseconds)
                            : '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge dot={meta.dot} variant={meta.variant}>
                              {meta.label}
                            </Badge>
                            {day.holidaytitle && (
                              <span className="max-w-[140px] truncate text-[11px] text-text-muted">
                                {day.holidaytitle}
                              </span>
                            )}
                            {day.leavetypename && (
                              <span className="max-w-[140px] truncate text-[11px] text-text-muted">
                                {day.leavetypename}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedDay(day)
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
        ) : activeTab === 'logs' ? (
          filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
              <Clock className="h-5 w-5 text-text-muted" />
              <p className="mt-2 text-[13px] font-semibold text-text">
                No attendance logs found
              </p>
              <p className="mt-0.5 text-xs text-text-muted">
                No punch entries recorded for the selected month / filter.
              </p>
            </div>
          ) : (
            <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Check In</th>
                    <th className="px-4 py-2.5">Check Out</th>
                    <th className="px-4 py-2.5">Duration</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredLogs.map((log) => {
                    const typeMeta = getLogTypeMeta(log.logtype)
                    const isOpen = !log.punchout
                    const isTodayLog = log.attendancedate === summary?.todaydate
                    return (
                      <tr key={log.id} className="hover:bg-bg/70">
                        <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-text">
                          {formatDateLabel(log.attendancedate)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <Badge variant={typeMeta.variant}>
                            {typeMeta.label}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text">
                          {formatTime(log.punchin, true)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                          {isOpen ? (
                            <span
                              className={`italic ${
                                isTodayLog ? 'text-success' : 'text-danger'
                              }`}
                            >
                              {isTodayLog ? 'Running...' : 'Missed Punch Out'}
                            </span>
                          ) : (
                            formatTime(log.punchout, true)
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold text-text-secondary">
                          {isOpen
                            ? '-'
                            : formatDuration(
                                Number(log.durationseconds || 0),
                                true,
                              )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <Badge
                            dot
                            variant={
                              isOpen
                                ? isTodayLog
                                  ? 'success'
                                  : 'danger'
                                : 'primary'
                            }
                          >
                            {isOpen
                              ? isTodayLog
                                ? 'Active'
                                : 'Missed Out'
                              : 'Completed'}
                          </Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : leaves.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <CalendarOff className="h-5 w-5 text-text-muted" />
            <p className="mt-2 text-[13px] font-semibold text-text">
              No leaves in this month
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              You have no leave requests overlapping{' '}
              {summary?.monthname} {summary?.year}.
            </p>
          </div>
        ) : (
          <div className="max-h-[60vh] min-h-0 flex-1 overflow-auto rounded-b-xl lg:max-h-none">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">Leave Type</th>
                  <th className="px-4 py-2.5">From</th>
                  <th className="px-4 py-2.5">To</th>
                  <th className="px-4 py-2.5">Days (This Month)</th>
                  <th className="px-4 py-2.5">Reason</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">HR Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leaves.map((lv) => {
                  const st = getLeaveStatusMeta(lv.status)
                  return (
                    <tr key={lv.id} className="hover:bg-bg/70">
                      <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-text">
                        {lv.leavetypename}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                        {formatDateLabel(lv.fromdate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                        {formatDateLabel(lv.todate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text">
                        <strong>{lv.daysinmonth}</strong>{' '}
                        {Number(lv.daysinmonth) === 1 ? 'day' : 'days'}
                        {Number(lv.totaldays) !== Number(lv.daysinmonth) && (
                          <span className="ml-1 text-[11px] text-text-muted">
                            (of {Number(lv.totaldays)})
                          </span>
                        )}
                      </td>
                      <td className="max-w-xs px-4 py-2.5 text-text-secondary">
                        <p className="truncate">{lv.reason || '-'}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge dot variant={st.variant}>
                          {st.label}
                        </Badge>
                      </td>
                      <td className="max-w-xs px-4 py-2.5 text-text-muted">
                        <p className="truncate">{lv.hrreason || '-'}</p>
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
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        maxWidth="max-w-lg"
        title={
          selectedDay
            ? `${formatDateLabel(selectedDay.attendancedate)} (${selectedDay.dayname})`
            : ''
        }
        subtitle="Check-in / check-out logs, leave & holiday details"
      >
        {selectedDay && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-bg p-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-text-muted">Status:</span>
                <Badge
                  dot={getStatusMeta(selectedDay.status).dot}
                  variant={getStatusMeta(selectedDay.status).variant}
                >
                  {getStatusMeta(selectedDay.status).label}
                </Badge>
              </div>
              <div className="text-xs text-text-secondary">
                Work:{' '}
                <strong className="text-text">
                  {selectedDay.logcount > 0
                    ? formatDuration(selectedDay.completedseconds)
                    : '00h 00m'}
                </strong>{' '}
                • Break:{' '}
                <strong className="text-text">
                  {formatDuration(selectedDay.breakseconds || 0)}
                </strong>
              </div>
            </div>

            {selectedDay.holidaytitle && (
              <Alert variant="warning">
                <strong>{selectedDay.holidaytype || 'Company'} Holiday:</strong>{' '}
                {selectedDay.holidaytitle}
              </Alert>
            )}

            {selectedDay.leavetypename && (
              <Alert variant="primary">
                <div>
                  <strong>Approved Leave:</strong> {selectedDay.leavetypename}
                  {selectedDay.leavereason ? ` — ${selectedDay.leavereason}` : ''}
                </div>
                {selectedDay.leavehrreason && (
                  <p className="mt-1 text-xs opacity-90">
                    HR Remark: {selectedDay.leavehrreason}
                  </p>
                )}
              </Alert>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold text-text-muted">
                Attendance Logs ({selectedDay.logs?.length || 0})
              </p>
              {!selectedDay.logs || selectedDay.logs.length === 0 ? (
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
                      {selectedDay.logs.map((log, i) => {
                        const typeMeta = getLogTypeMeta(log.logtype)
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
                                    selectedDay.istoday
                                      ? 'italic text-success'
                                      : 'italic text-danger'
                                  }
                                >
                                  {selectedDay.istoday
                                    ? 'Running...'
                                    : 'Missed Punch Out'}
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
              <Button variant="secondary" onClick={() => setSelectedDay(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Reports
