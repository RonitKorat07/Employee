import { useEffect, useState } from 'react'
import {
  CalendarDays,
  Clock,
  Coffee,
  Eye,
  LogIn,
  LogOut,
  Play,
  Timer,
  Utensils,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { getData, postData } from '../../common/apiService.js'
import Alert from '../../components/ui/Alert.jsx'
import Badge from '../../components/ui/Badge.jsx'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Modal from '../../components/ui/Modal.jsx'
import StatCard from '../../components/ui/StatCard.jsx'
import { useToast } from '../../components/ui/Toast.jsx'

// Parse SQL local string "YYYY-MM-DDTHH:mm:ss" as local wall-clock time without UTC shift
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
  ABSENT: { label: 'Absent', variant: 'danger', dot: true },
}

const LOG_TYPE_META = {
  WORK: { label: 'Working', variant: 'success' },
  LUNCH: { label: 'Lunch Break', variant: 'warning' },
  BREAK: { label: 'Break', variant: 'primary' },
}

const getStatusMeta = (status) =>
  STATUS_META[status] || { label: status || '-', variant: 'primary', dot: false }

const getLogTypeMeta = (logtype) =>
  LOG_TYPE_META[logtype] || { label: logtype || 'Working', variant: 'primary' }

function Attendance() {
  const toast = useToast()

  const [today, setToday] = useState(null)
  const [todayLogs, setTodayLogs] = useState([])
  const [last7Days, setLast7Days] = useState([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState('')

  // Offset (ms) between SQL Server wall-clock time and browser Date.now()
  const [serverOffsetMs, setServerOffsetMs] = useState(0)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const [selectedDay, setSelectedDay] = useState(null)

  const syncServerClock = (serverNowStr) => {
    const serverDt = parseSqlDateTime(serverNowStr)
    if (!serverDt) return
    setServerOffsetMs(serverDt.getTime() - Date.now())
  }

  const fetchAttendance = async () => {
    try {
      setLoading(true)
      const [todayRes, daysRes] = await Promise.all([
        getData(API_ENDPOINTS.ATTENDANCE.TODAY),
        getData(API_ENDPOINTS.ATTENDANCE.LAST_7_DAYS),
      ])
      setToday(todayRes.today || null)
      setTodayLogs(todayRes.logs || [])
      setLast7Days(daysRes.days || [])
      if (todayRes.today?.servernow) {
        syncServerClock(todayRes.today.servernow)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAttendance()
  }, [])

  // Live 1-second tick synced with SQL Server clock
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const hasActive = Boolean(today?.hasactivesession)
  const activeType = today?.activelogtype || null
  const isWorking = activeType === 'WORK'
  const isOnBreak = activeType === 'LUNCH' || activeType === 'BREAK'

  const serverNowDate = new Date(nowMs + serverOffsetMs)

  const activeStartDt = hasActive ? parseSqlDateTime(today?.activepunchin) : null
  const activeElapsedSec = activeStartDt
    ? Math.max(0, Math.floor((serverNowDate.getTime() - activeStartDt.getTime()) / 1000))
    : 0

  // Working timer ticks only during WORK; Break timer ticks only during LUNCH/BREAK
  const liveWorkingSec =
    Number(today?.completedseconds || 0) + (isWorking ? activeElapsedSec : 0)
  const liveBreakSec =
    Number(today?.breakseconds || 0) + (isOnBreak ? activeElapsedSec : 0)

  const runAction = async (key, endpoint, body) => {
    try {
      setActionLoading(key)
      const res = await postData(endpoint, body)
      setToday(res.today || null)
      setTodayLogs(res.logs || [])
      if (res.today?.servernow) {
        syncServerClock(res.today.servernow)
      }
      if (res.message) toast.success(res.message)
      const daysRes = await getData(API_ENDPOINTS.ATTENDANCE.LAST_7_DAYS)
      setLast7Days(daysRes.days || [])
    } catch (err) {
      toast.error(err.message)
    } finally {
      setActionLoading('')
    }
  }

  const todayMeta = getStatusMeta(today?.status)

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-text sm:text-xl">Attendance</h1>
          <p className="text-xs text-text-muted">
            Track daily working, lunch break, and short break logs using server time.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary sm:self-auto">
          <Clock className="h-3.5 w-3.5 text-primary" />
          <span>
            Server time:{' '}
            <strong className="tabular-nums text-text">
              {serverNowDate.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true,
              })}
            </strong>
          </span>
        </div>
      </div>

      {/* Holiday / Approved Leave Banner */}
      {!loading && today?.holidaytitle && (
        <Alert variant="warning">
          Today is a <strong>{today.holidaytype || 'Company'} Holiday</strong>:{' '}
          {today.holidaytitle}.
        </Alert>
      )}
      {!loading && today?.leavetypename && (
        <Alert variant="primary">
          You have an approved <strong>{today.leavetypename}</strong> for today
          {today.leavereason ? ` — ${today.leavereason}` : ''}.
        </Alert>
      )}

      {/* Main Punch Card */}
      <Card className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-text">
              {today?.todaydate ? formatDateLabel(today.todaydate) : 'Today'}
            </h2>
            {!loading && (
              <Badge dot={todayMeta.dot} variant={todayMeta.variant}>
                {todayMeta.label}
              </Badge>
            )}
          </div>

          <p className="text-xs text-text-muted">
            {loading
              ? 'Loading today status...'
              : isWorking
                ? `Working since ${formatTime(today?.activepunchin, true)}`
                : isOnBreak
                  ? `On ${activeType === 'LUNCH' ? 'lunch break' : 'short break'} since ${formatTime(today?.activepunchin, true)}`
                  : todayLogs.length > 0
                    ? `${todayLogs.length} log entries recorded today. Punch in again to resume work.`
                    : 'You have not punched in yet today.'}
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <div className="flex items-center gap-2">
              <Timer
                className={`h-5 w-5 ${isWorking ? 'text-success' : 'text-primary'}`}
              />
              <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-text">
                {loading ? '--h --m --s' : formatDuration(liveWorkingSec, true)}
              </span>
              <span className="text-xs text-text-muted">working</span>
            </div>

            {liveBreakSec > 0 && (
              <div className="flex items-center gap-1.5 rounded-lg bg-warning-soft/70 px-2.5 py-1 text-xs font-semibold text-warning">
                <Coffee className="h-3.5 w-3.5" />
                <span className="font-mono tabular-nums">
                  {formatDuration(liveBreakSec, true)}
                </span>
                <span className="font-normal">break</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!hasActive && (
            <Button
              size="lg"
              variant="success"
              loading={actionLoading === 'in'}
              disabled={loading || Boolean(actionLoading)}
              onClick={() => runAction('in', API_ENDPOINTS.ATTENDANCE.PUNCH_IN)}
            >
              <LogIn className="h-4 w-4" />
              <span>{todayLogs.length > 0 ? 'Punch In Again' : 'Punch In'}</span>
            </Button>
          )}

          {isWorking && (
            <>
              <Button
                variant="secondary"
                loading={actionLoading === 'lunch'}
                disabled={Boolean(actionLoading)}
                onClick={() =>
                  runAction('lunch', API_ENDPOINTS.ATTENDANCE.BREAK, {
                    type: 'LUNCH',
                  })
                }
              >
                <Utensils className="h-4 w-4 text-warning" />
                <span>Lunch Break</span>
              </Button>

              <Button
                variant="secondary"
                loading={actionLoading === 'break'}
                disabled={Boolean(actionLoading)}
                onClick={() =>
                  runAction('break', API_ENDPOINTS.ATTENDANCE.BREAK, {
                    type: 'BREAK',
                  })
                }
              >
                <Coffee className="h-4 w-4 text-primary" />
                <span>Break</span>
              </Button>

              <Button
                variant="danger"
                loading={actionLoading === 'out'}
                disabled={Boolean(actionLoading)}
                onClick={() => runAction('out', API_ENDPOINTS.ATTENDANCE.PUNCH_OUT)}
              >
                <LogOut className="h-4 w-4" />
                <span>Punch Out</span>
              </Button>
            </>
          )}

          {isOnBreak && (
            <>
              <Button
                variant="success"
                loading={actionLoading === 'resume'}
                disabled={Boolean(actionLoading)}
                onClick={() =>
                  runAction('resume', API_ENDPOINTS.ATTENDANCE.PUNCH_IN)
                }
              >
                <Play className="h-4 w-4" />
                <span>Resume Work</span>
              </Button>

              <Button
                variant="danger"
                loading={actionLoading === 'out'}
                disabled={Boolean(actionLoading)}
                onClick={() => runAction('out', API_ENDPOINTS.ATTENDANCE.PUNCH_OUT)}
              >
                <LogOut className="h-4 w-4" />
                <span>Punch Out</span>
              </Button>
            </>
          )}
        </div>
      </Card>

      {/* Today Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="First punch in"
          value={today?.firstpunchin ? formatTime(today.firstpunchin) : '-'}
          subtitle="Today's start time"
          icon={LogIn}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Last punch out"
          value={
            hasActive
              ? 'Active'
              : today?.lastpunchout
                ? formatTime(today.lastpunchout)
                : '-'
          }
          subtitle={hasActive ? 'Session running' : 'Latest checkout'}
          icon={LogOut}
          iconBg="bg-danger-soft"
          iconColor="text-danger"
        />
        <StatCard
          label="Working hours"
          value={formatDuration(liveWorkingSec)}
          subtitle="Target: 08h 00m"
          icon={Timer}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Break time"
          value={formatDuration(liveBreakSec)}
          subtitle="Lunch & short breaks"
          icon={Coffee}
          iconBg="bg-warning-soft"
          iconColor="text-warning"
        />
      </div>

      {/* Today's Logs */}
      <Card className="p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-text">
              Today&apos;s Attendance Logs
            </h3>
            <p className="text-[11px] text-text-muted">
              Working, lunch break, and short break entries recorded today
            </p>
          </div>
          <Badge variant="primary">
            {todayLogs.length} {todayLogs.length === 1 ? 'entry' : 'entries'}
          </Badge>
        </div>

        {loading ? (
          <p className="px-4 py-6 text-center text-[13px] text-text-muted">
            Loading logs...
          </p>
        ) : todayLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
            <Clock className="h-5 w-5 text-text-muted" />
            <p className="mt-2 text-[13px] font-semibold text-text">
              No logs recorded today
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              Click Punch In above to start tracking your workday.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Start Time</th>
                  <th className="px-4 py-2.5">End Time</th>
                  <th className="px-4 py-2.5">Duration</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {todayLogs.map((log, idx) => {
                  const isOpen = !log.punchout
                  const typeMeta = getLogTypeMeta(log.logtype)
                  const durationSec = isOpen
                    ? activeElapsedSec
                    : Number(log.durationseconds || 0)
                  return (
                    <tr key={log.id} className="hover:bg-bg/60">
                      <td className="px-4 py-2.5 font-medium text-text-muted">
                        {idx + 1}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge variant={typeMeta.variant}>{typeMeta.label}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text">
                        {formatTime(log.punchin, true)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-secondary">
                        {isOpen ? (
                          <span className="italic text-success">Running...</span>
                        ) : (
                          formatTime(log.punchout, true)
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold text-text-secondary">
                        {formatDuration(durationSec, true)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge dot variant={isOpen ? 'success' : 'primary'}>
                          {isOpen ? 'Active' : 'Completed'}
                        </Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Last 7 Days Table */}
      <Card className="p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-text">Last 7 Days</h3>
            <p className="text-[11px] text-text-muted">
              Click any day to view all working &amp; break log entries
            </p>
          </div>
          <CalendarDays className="h-4 w-4 text-text-muted" />
        </div>

        {loading ? (
          <p className="px-4 py-8 text-center text-[13px] text-text-muted">
            Loading last 7 days...
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-border bg-bg text-xs font-semibold text-text-muted">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Day</th>
                  <th className="px-4 py-2.5">First In</th>
                  <th className="px-4 py-2.5">Last Out</th>
                  <th className="px-4 py-2.5">Working Time</th>
                  <th className="px-4 py-2.5">Break Time</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {last7Days.map((day) => {
                  const meta = getStatusMeta(day.status)
                  const isTodayRow = Boolean(day.istoday)
                  const workSec = isTodayRow
                    ? liveWorkingSec
                    : Number(day.completedseconds || 0)
                  const breakSec = isTodayRow
                    ? liveBreakSec
                    : Number(day.breakseconds || 0)
                  return (
                    <tr
                      key={day.attendancedate}
                      onClick={() => setSelectedDay(day)}
                      className={`cursor-pointer transition ${
                        isTodayRow
                          ? 'bg-primary-soft/25 hover:bg-primary-soft/45'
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
                        {isTodayRow && hasActive ? (
                          <span className="text-xs italic text-success">
                            Active
                          </span>
                        ) : day.hasopen ? (
                          <span className="text-xs italic text-danger">
                            Missed
                          </span>
                        ) : (
                          formatTime(day.lastpunchout)
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-text">
                        {day.logcount > 0 ? formatDuration(workSec) : '-'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">
                        {breakSec > 0 ? formatDuration(breakSec) : '-'}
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
        subtitle="Daily summary and working / break log entries"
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
                    ? formatDuration(
                        selectedDay.istoday
                          ? liveWorkingSec
                          : Number(selectedDay.completedseconds || 0),
                      )
                    : '00h 00m'}
                </strong>
                {' '}• Break:{' '}
                <strong className="text-text">
                  {formatDuration(
                    selectedDay.istoday
                      ? liveBreakSec
                      : Number(selectedDay.breakseconds || 0),
                  )}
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
                <strong>Approved Leave:</strong> {selectedDay.leavetypename}
                {selectedDay.leavereason ? ` — ${selectedDay.leavereason}` : ''}
              </Alert>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold text-text-muted">
                Logs ({selectedDay.logs?.length || 0})
              </p>
              {!selectedDay.logs || selectedDay.logs.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border bg-bg px-3 py-5 text-center text-xs text-text-muted">
                  No logs recorded on this date.
                </p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-bg font-semibold text-text-muted">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2">Start</th>
                        <th className="px-3 py-2">End</th>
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

export default Attendance
