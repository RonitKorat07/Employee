import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  Cake,
  CalendarClock,
  CalendarDays,
  FileBarChart2,
  UserCheck,
  Users,
} from 'lucide-react'
import { API_ENDPOINTS } from '../../common/apiEndpoints.js'
import { getData } from '../../common/apiService.js'
import { decodeToken } from '../../common/authStorage.js'
import Badge from '../../components/ui/Badge.jsx'
import Card from '../../components/ui/Card.jsx'
import StatCard from '../../components/ui/StatCard.jsx'

const formatShortDate = (dateStr) => {
  if (!dateStr) return '-'
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
  })
}

function HrDashboard() {
  const user = decodeToken()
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
        const data = await getData(API_ENDPOINTS.DASHBOARD.HR)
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(17,24,39,0.03)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-text sm:text-xl">
              Welcome back, {user?.name || 'HR'}
            </h1>
            <Badge dot variant="primary">
              HR
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-text-muted">
            Organization overview for {today}
          </p>
        </div>

        <Link
          to="/hr/attendance-report"
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:bg-surface-alt hover:text-text sm:self-auto"
        >
          <span>Attendance Report</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total employees"
          value={loading ? '...' : summary?.totalusers ?? 0}
          subtitle={`${summary?.unassignedusers ?? 0} without department`}
          icon={Users}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Active staff"
          value={loading ? '...' : summary?.activeusers ?? 0}
          subtitle="Currently active"
          icon={UserCheck}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Departments"
          value={loading ? '...' : summary?.totaldepartments ?? 0}
          subtitle={`${summary?.activedepartments ?? 0} active`}
          icon={Building2}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Pending leaves"
          value={loading ? '...' : summary?.pendingleaves ?? 0}
          subtitle="Awaiting review"
          icon={CalendarClock}
          iconBg="bg-warning-soft"
          iconColor="text-warning"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text">Quick actions</h3>
            <span className="text-[11px] font-medium text-text-muted">
              HR Workspace
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Link
              to="/hr/employees"
              className="flex items-center justify-between rounded-lg border border-border bg-bg p-3 transition hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-text">Employees</p>
                  <p className="text-[11px] text-text-muted">
                    Manage staff &amp; departments
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-text-muted" />
            </Link>

            <Link
              to="/hr/departments"
              className="flex items-center justify-between rounded-lg border border-border bg-bg p-3 transition hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-success-soft text-success">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-text">Departments</p>
                  <p className="text-[11px] text-text-muted">
                    Create &amp; organize teams
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-text-muted" />
            </Link>

            <Link
              to="/hr/attendance-report"
              className="flex items-center justify-between rounded-lg border border-border bg-bg p-3 transition hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <FileBarChart2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-text">
                    Attendance Report
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Daily &amp; monthly attendance
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-text-muted" />
            </Link>

            <Link
              to="/hr/leaves"
              className="flex items-center justify-between rounded-lg border border-border bg-bg p-3 transition hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning-soft text-warning">
                  <CalendarClock className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-text">
                    Leave Management
                  </p>
                  <p className="text-[11px] text-text-muted">
                    {summary?.pendingleaves ?? 0} pending request(s)
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-text-muted" />
            </Link>
          </div>
        </Card>

        <Card className="space-y-4">
          {/* Today's Attendance Snapshot */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-text">
                Today&apos;s attendance
              </h3>
              {summary?.todayisholiday && (
                <Badge variant="primary">Holiday</Badge>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-success-soft/70 px-2 py-2">
                <p className="text-base font-bold text-success">
                  {loading ? '-' : summary?.todaypresent ?? 0}
                </p>
                <p className="text-[10px] font-medium text-text-secondary">
                  Present
                </p>
              </div>
              <div className="rounded-lg bg-primary-soft/70 px-2 py-2">
                <p className="text-base font-bold text-primary">
                  {loading ? '-' : summary?.todayonleave ?? 0}
                </p>
                <p className="text-[10px] font-medium text-text-secondary">
                  On Leave
                </p>
              </div>
              <div className="rounded-lg bg-warning-soft/70 px-2 py-2">
                <p className="text-base font-bold text-warning">
                  {loading ? '-' : summary?.todaynotpunchedin ?? 0}
                </p>
                <p className="text-[10px] font-medium text-text-secondary">
                  Not In
                </p>
              </div>
            </div>
          </div>

          {/* Upcoming Holidays & Birthdays */}
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-xs font-semibold text-text-muted">Upcoming</p>

            {loading ? (
              <p className="text-xs text-text-muted">Loading...</p>
            ) : holidays.length === 0 && birthdays.length === 0 ? (
              <p className="text-xs text-text-muted">No upcoming events.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {holidays.map((h) => (
                  <div
                    key={`h-${h.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-bg px-2.5 py-2"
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
                    className="flex items-center justify-between gap-2 rounded-lg bg-bg px-2.5 py-2"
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
          </div>
        </Card>
      </div>
    </div>
  )
}

export default HrDashboard
