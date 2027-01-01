import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { decodeToken } from '../common/authStorage.js'
import { ROLES } from '../common/roles.js'
import Sidebar from '../components/Sidebar.jsx'
import Badge from '../components/ui/Badge.jsx'

const getPageTitle = (pathname) => {
  if (pathname.startsWith('/hr/dashboard')) return 'HR Dashboard'
  if (pathname.startsWith('/hr/leaves')) return 'Leave Management'
  if (pathname.startsWith('/employee/dashboard')) return 'Employee Dashboard'
  if (pathname.startsWith('/employee/leaves')) return 'My Leaves'
  if (pathname.startsWith('/holidays')) return 'Holidays'
  if (pathname.startsWith('/birthdays')) return 'Birthdays'
  if (pathname.startsWith('/profile')) return 'Profile'
  return 'Dashboard'
}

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

function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [user, setUser] = useState(() => decodeToken())
  const { pathname } = useLocation()
  const role = user?.rolename?.toLowerCase() || ''

  useEffect(() => {
    const syncUser = () => setUser(decodeToken())
    window.addEventListener('auth-updated', syncUser)
    return () => window.removeEventListener('auth-updated', syncUser)
  }, [])

  return (
    <div className="flex min-h-screen bg-bg text-text lg:h-screen lg:overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
        {/* Compact Sticky Header */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-sm sm:px-5 lg:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="cursor-pointer rounded-lg border border-border p-1.5 text-text-muted hover:bg-surface-alt hover:text-text lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h2 className="text-sm font-semibold text-text sm:text-base">
              {getPageTitle(pathname)}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge dot variant={role === ROLES.HR ? 'primary' : 'success'}>
              {role === ROLES.HR ? 'HR' : 'Employee'}
            </Badge>
            <div className="hidden h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary sm:flex">
              {getInitials(user?.name)}
            </div>
          </div>
        </header>

        {/* Full-width fluid container that scales cleanly from mobile to 4K */}
        <main className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto p-4 sm:p-5 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default DashboardLayout
