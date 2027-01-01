import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from 'lucide-react'
import { decodeToken } from '../../common/authStorage.js'
import Badge from '../../components/ui/Badge.jsx'
import Card from '../../components/ui/Card.jsx'
import StatCard from '../../components/ui/StatCard.jsx'

function EmployeeDashboard() {
  const user = decodeToken()
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(17,24,39,0.03)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-text sm:text-xl">
              Welcome back, {user?.name || 'Employee'}
            </h1>
            <Badge dot variant="success">
              Active
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-text-muted">
            Personal workspace overview for {today}
          </p>
        </div>

        <Link
          to="/holidays"
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:bg-surface-alt hover:text-text sm:self-auto"
        >
          <span>View holidays</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Attendance status"
          value="Active"
          subtitle="Account enabled"
          icon={CheckCircle2}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Leave balance"
          value="0"
          subtitle="Available days"
          icon={CalendarDays}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Access level"
          value="Employee"
          subtitle="Role verified"
          icon={ShieldCheck}
          iconBg="bg-info-soft"
          iconColor="text-info"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text">
              Upcoming updates
            </h3>
            <span className="text-[11px] font-medium text-text-muted">
              Today
            </span>
          </div>
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-bg px-4 py-8 text-center">
            <Clock className="h-5 w-5 text-text-muted" />
            <p className="mt-2 text-[13px] font-semibold text-text">
              You are all caught up
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              Announcements and attendance updates will appear here.
            </p>
          </div>
        </Card>

        <Card>
          <h3 className="mb-3 text-sm font-semibold text-text">My account</h3>
          <div className="space-y-2 text-[13px]">
            <div className="flex items-center justify-between rounded-lg bg-bg px-3 py-2">
              <span className="text-text-muted">Name</span>
              <span className="font-medium text-text">{user?.name || '-'}</span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-bg px-3 py-2">
              <span className="text-text-muted">Email</span>
              <span className="truncate font-medium text-text">
                {user?.email || '-'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-bg px-3 py-2">
              <span className="text-text-muted">Role</span>
              <Badge variant="primary">Employee</Badge>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}

export default EmployeeDashboard
