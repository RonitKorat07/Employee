import { Navigate, createBrowserRouter } from 'react-router-dom'
import { decodeToken, getAccessToken } from '../common/authStorage.js'
import { ROLES } from '../common/roles.js'
import ProtectedRoute, { getHomeByRole } from './ProtectedRoute.jsx'
import DashboardLayout from '../layouts/DashboardLayout.jsx'
import Login from '../pages/auth/Login.jsx'
import Signup from '../pages/auth/Signup.jsx'
import HrDashboard from '../pages/hr/HrDashboard.jsx'
import LeaveManagement from '../pages/hr/LeaveManagement.jsx'
import EmployeeDashboard from '../pages/employee/EmployeeDashboard.jsx'
import MyLeaves from '../pages/employee/MyLeaves.jsx'
import Holidays from '../pages/common/Holidays.jsx'
import Birthdays from '../pages/common/Birthdays.jsx'
import Profile from '../pages/common/Profile.jsx'
import NotFound from '../pages/common/NotFound.jsx'

function RootRedirect() {
  const token = getAccessToken()
  if (!token) return <Navigate to="/login" replace />

  const user = decodeToken()
  const role = user?.rolename?.toLowerCase()
  return <Navigate to={getHomeByRole(role)} replace />
}

export const router = createBrowserRouter([
  { path: '/', element: <RootRedirect /> },
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Signup /> },
  {
    element: (
      <ProtectedRoute>
        <DashboardLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: '/hr/dashboard',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.HR]}>
            <HrDashboard />
          </ProtectedRoute>
        ),
      },
      {
        path: '/hr/leaves',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.HR]}>
            <LeaveManagement />
          </ProtectedRoute>
        ),
      },
      {
        path: '/employee/dashboard',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.EMPLOYEE]}>
            <EmployeeDashboard />
          </ProtectedRoute>
        ),
      },
      {
        path: '/employee/leaves',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.EMPLOYEE]}>
            <MyLeaves />
          </ProtectedRoute>
        ),
      },
      {
        path: '/holidays',
        element: <Holidays />,
      },
      {
        path: '/birthdays',
        element: <Birthdays />,
      },
      {
        path: '/profile',
        element: <Profile />,
      },
    ],
  },
  { path: '*', element: <NotFound /> },
])
