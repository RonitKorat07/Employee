import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Briefcase,
  Building2,
  Cake,
  CalendarDays,
  CalendarOff,
  Clock,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  UserCircle,
  Users,
  X,
} from 'lucide-react'
import { API_ENDPOINTS } from '../common/apiEndpoints.js'
import { postData } from '../common/apiService.js'
import { clearTokens, decodeToken } from '../common/authStorage.js'
import { ROLES } from '../common/roles.js'

const getInitials = (name = '') => {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'U'
  )
}

function Sidebar({ open, onClose }) {
  const navigate = useNavigate()
  const [user, setUser] = useState(() => decodeToken())
  const role = user?.rolename?.toLowerCase() || ''

  useEffect(() => {
    const syncUser = () => setUser(decodeToken())
    window.addEventListener('auth-updated', syncUser)
    return () => window.removeEventListener('auth-updated', syncUser)
  }, [])

  const handleLogout = async () => {
    try {
      await postData(API_ENDPOINTS.AUTH.LOGOUT)
    } catch {
      // Clear local tokens even if server call fails
    } finally {
      clearTokens()
      navigate('/login')
    }
  }

  const linkClass = ({ isActive }) =>
    `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
      isActive
        ? 'bg-sidebar-active text-white'
        : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-text'
    }`

  return (
    <>
      {/* Mobile / tablet backdrop */}
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-56 shrink-0 flex-col bg-sidebar text-sidebar-text transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-white">
              <Briefcase className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm font-bold text-sidebar-text">
              Employee Portal
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="cursor-pointer rounded-md p-1 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-text lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
          <div>
            <p className="mb-1.5 px-2.5 text-[11px] font-medium text-sidebar-muted">
              Workspace
            </p>
            <div className="space-y-0.5">
              {role === ROLES.HR && (
                <>
                  <NavLink
                    to="/hr/dashboard"
                    onClick={onClose}
                    className={linkClass}
                  >
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                    <span>Dashboard</span>
                  </NavLink>
                  <NavLink
                    to="/hr/employees"
                    onClick={onClose}
                    className={linkClass}
                  >
                    <Users className="h-4 w-4 shrink-0" />
                    <span>Employees</span>
                  </NavLink>
                  <NavLink
                    to="/hr/departments"
                    onClick={onClose}
                    className={linkClass}
                  >
                    <Building2 className="h-4 w-4 shrink-0" />
                    <span>Departments</span>
                  </NavLink>
                  <NavLink
                    to="/hr/attendance-report"
                    onClick={onClose}
                    className={linkClass}
                  >
                    <FileBarChart2 className="h-4 w-4 shrink-0" />
                    <span>Attendance Report</span>
                  </NavLink>
                  <NavLink
                    to="/hr/leaves"
                    onClick={onClose}
                    className={linkClass}
                  >
                    <CalendarOff className="h-4 w-4 shrink-0" />
                    <span>Leave Management</span>
                  </NavLink>
                </>
              )}

              {role === ROLES.EMPLOYEE && (
                <>
                  <NavLink
                    to="/employee/dashboard"
                    onClick={onClose}
                    className={linkClass}
                  >
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                    <span>Dashboard</span>
                  </NavLink>
                  <NavLink
                    to="/employee/attendance"
                    onClick={onClose}
                    className={linkClass}
                  >
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>Attendance</span>
                  </NavLink>
                  <NavLink
                    to="/employee/reports"
                    onClick={onClose}
                    className={linkClass}
                  >
                    <FileBarChart2 className="h-4 w-4 shrink-0" />
                    <span>Reports</span>
                  </NavLink>
                  <NavLink
                    to="/employee/leaves"
                    onClick={onClose}
                    className={linkClass}
                  >
                    <CalendarOff className="h-4 w-4 shrink-0" />
                    <span>My Leaves</span>
                  </NavLink>
                </>
              )}

              <NavLink to="/holidays" onClick={onClose} className={linkClass}>
                <CalendarDays className="h-4 w-4 shrink-0" />
                <span>Holidays</span>
              </NavLink>

              <NavLink to="/birthdays" onClick={onClose} className={linkClass}>
                <Cake className="h-4 w-4 shrink-0" />
                <span>Birthdays</span>
              </NavLink>
            </div>
          </div>

          <div>
            <p className="mb-1.5 px-2.5 text-[11px] font-medium text-sidebar-muted">
              Account
            </p>
            <div className="space-y-0.5">
              <NavLink to="/profile" onClick={onClose} className={linkClass}>
                <UserCircle className="h-4 w-4 shrink-0" />
                <span>Profile</span>
              </NavLink>
            </div>
          </div>
        </nav>

        {/* Compact Footer User + Logout */}
        <div className="border-t border-sidebar-border p-3">
          <div className="mb-2 flex items-center gap-2.5 rounded-lg bg-sidebar-hover px-2.5 py-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/25 text-[11px] font-bold text-indigo-300">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-sidebar-text">
                {user?.name || 'User'}
              </p>
              <p className="truncate text-[11px] text-sidebar-muted">
                {role === ROLES.HR ? 'HR' : 'Employee'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-sidebar-border px-2.5 py-1.5 text-xs font-medium text-sidebar-muted transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
