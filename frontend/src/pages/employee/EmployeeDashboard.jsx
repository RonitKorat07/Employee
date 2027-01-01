import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Cake,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  Clock,
  FileBarChart2,
  Timer,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { getData } from '../../common/apiService.js'
import { decodeToken } from '../../common/authStorage.js'
import Badge from '../../components/ui/Badge.jsx'
import Card from '../../components/ui/Card.jsx'
import StatCard from '../../components/ui/StatCard.jsx'

const STATUS_LABEL = {
  WORKING: 'Working',
  LUNCH: 'Lunch Break',
  BREAK: 'Break',
  PRESENT: 'Present',
  HALF_DAY: 'Half Day',
  LEAVE: 'On Leave',
  HOLIDAY: 'Holiday',
  WEEK_OFF: 'Week Off',
  NOT_PUNCHED_IN: 'Not Punched In',
}

const formatDuration = (totalSeconds = 0) => {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const hours = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  return `${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`
}

const formatShortDate = (dateStr) => {
  if (!dateStr) return '-'
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
  })
}

function EmployeeDashboard() {
  const tokenUser = decodeToken()
  const [summary, setSummary] = useState(null)
  const [holidays, setHolidays] = useState([])
  const [birthdays, setBirthdays] = useState([])
  const [loading, setLoading] = useState(true)

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        setLoading(true)
        const data = await getData(API_ENDPOINTS.DASHBOARD.EMPLOYEE)
        setSummary(data.summary || null)
        setHolidays(data.upcomingHolidays || [])
        setBirthdays(data.upcomingBirthdays || [])
      } catch {
        // Keep empty safe state
      } finally {
        setLoading(false)
      }
    }

    fetchDashboard()
  }, [])

  const todayStatusText =
    STATUS_LABEL[summary?.todaystatus] || summary?.todaystatus || '-'

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(17,24,39,0.03)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-text sm:text-xl">
              Welcome back, {summary?.name || tokenUser?.name || 'Employee'}
            </h1>
            <Badge dot variant="success">
              Employee
            </Badge>
            {summary?.departmentname && (
              <Badge variant="primary">{summary.departmentname}</Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-text-muted">
            Your workspace overview for {today}
          </p>
        </div>

        <Link
          to="/employee/attendance"
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:bg-surface-alt hover:text-text sm:self-auto"
        >
          <span>Open Attendance</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Today status"
          value={loading ? '...' : todayStatusText}
          subtitle={`${formatDuration(summary?.todayworkseconds)} worked today`}
          icon={Clock}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Present (this month)"
          value={loading ? '...' : summary?.monthpresentdays ?? 0}
          subtitle={`${summary?.monthhalfdays ?? 0} half day(s)`}
          icon={CalendarCheck}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Work hours (month)"
          value={loading ? '...' : formatDuration(summary?.monthworkseconds)}
          subtitle="Completed work time"
          icon={Timer}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Pending leaves"
          value={loading ? '...' : summary?.pendingleaves ?? 0}
          subtitle={`${summary?.approvedleavedays ?? 0} approved day(s) this year`}
          icon={CalendarClock}
          iconBg="bg-warning-soft"
          iconColor="text-warning"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text">Quick links</h3>
            <span className="text-[11px] font-medium text-text-muted">
              Employee Workspace
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Link
              to="/employee/attendance"
              className="flex items-center justify-between rounded-lg border border-border bg-bg p-3 transition hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-success-soft text-success">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-text">
                    Attendance
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Punch in, breaks &amp; last 7 days
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-text-muted" />
            </Link>

            <Link
              to="/employee/reports"
              className="flex items-center justify-between rounded-lg border border-border bg-bg p-3 transition hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <FileBarChart2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-text">Reports</p>
                  <p className="text-[11px] text-text-muted">
                    Monthly logs &amp; leaves
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-text-muted" />
            </Link>

            <Link
              to="/employee/leaves"
              className="flex items-center justify-between rounded-lg border border-border bg-bg p-3 transition hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning-soft text-warning">
                  <CalendarOff className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-text">
                    My Leaves
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Apply &amp; track requests
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-text-muted" />
            </Link>

            <Link
              to="/holidays"
              className="flex items-center justify-between rounded-lg border border-border bg-bg p-3 transition hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <CalendarDays className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-text">
                    Holidays
                  </p>
                  <p className="text-[11px] text-text-muted">
                    View company calendar
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-text-muted" />
            </Link>
          </div>
        </Card>

        <Card>
          <h3 className="mb-3 text-sm font-semibold text-text">Upcoming</h3>

          {loading ? (
            <p className="text-xs text-text-muted">Loading...</p>
          ) : holidays.length === 0 && birthdays.length === 0 ? (
            <p className="text-xs text-text-muted">No upcoming events.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {holidays.map((h) => (
                <div
                  key={`h-${h.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-bg px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <CalendarDays className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate font-medium text-text">
                      {h.title}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] text-text-muted">
                    {formatShortDate(h.fromdate)}
                  </span>
                </div>
              ))}

              {birthdays.map((b) => (
                <div
                  key={`b-${b.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-bg px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Cake className="h-3.5 w-3.5 shrink-0 text-warning" />
                    <span className="truncate font-medium text-text">
                      {b.name}&apos;s Birthday
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] text-text-muted">
                    {b.istoday ? 'Today' : `${b.daysleft}d`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

export default EmployeeDashboard
