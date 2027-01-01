import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react'
import { decodeToken } from '../../common/authStorage.js'
import Badge from '../../components/ui/Badge.jsx'
import Card from '../../components/ui/Card.jsx'
import StatCard from '../../components/ui/StatCard.jsx'

function HrDashboard() {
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
          to="/holidays"
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition hover:bg-surface-alt hover:text-text sm:self-auto"
        >
          <span>Manage holidays</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total employees"
          value="0"
          subtitle="Employee module pending"
          icon={Users}
          iconBg="bg-primary-soft"
          iconColor="text-primary"
        />
        <StatCard
          label="Active staff"
          value="0"
          subtitle="Currently active"
          icon={UserCheck}
          iconBg="bg-success-soft"
          iconColor="text-success"
        />
        <StatCard
          label="Pending requests"
          value="0"
          subtitle="Awaiting review"
          icon={CalendarClock}
          iconBg="bg-warning-soft"
          iconColor="text-warning"
        />
        <StatCard
          label="Access level"
          value="HR"
          subtitle="Role verified"
          icon={ShieldCheck}
          iconBg="bg-info-soft"
          iconColor="text-info"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text">Recent activity</h3>
            <span className="text-[11px] font-medium text-text-muted">
              Latest
            </span>
          </div>
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-bg px-4 py-8 text-center">
            <ClipboardList className="h-5 w-5 text-text-muted" />
            <p className="mt-2 text-[13px] font-semibold text-text">
              No recent activity yet
            </p>
            <p className="mt-0.5 text-xs text-text-muted">
              Updates will appear here as modules are added.
            </p>
          </div>
        </Card>

        <Card>
          <h3 className="mb-3 text-sm font-semibold text-text">
            Quick overview
          </h3>
          <div className="space-y-2 text-[13px]">
            <div className="flex items-center justify-between rounded-lg bg-bg px-3 py-2">
              <span className="text-text-muted">Signed in as</span>
              <span className="font-medium text-text">{user?.name || '-'}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-bg px-3 py-2">
              <span className="text-text-muted">Workspace</span>
              <span className="font-medium text-text">HR Portal</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-bg px-3 py-2">
              <span className="text-text-muted">Status</span>
              <Badge dot variant="success">
                Active
              </Badge>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}

export default HrDashboard
