import { Navigate } from 'react-router-dom'
import { decodeToken, getAccessToken } from '../common/authStorage.js'
import { ROLES } from '../common/roles.js'

// Role wise home dashboard route
export const getHomeByRole = (role) => {
  if (role === ROLES.HR) return '/hr/dashboard'
  if (role === ROLES.EMPLOYEE) return '/employee/dashboard'
  return '/login'
}

function ProtectedRoute({ children, allowedRoles }) {
  const token = getAccessToken()
  if (!token) {
    return <Navigate to="/login" replace />
  }

  const user = decodeToken()
  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const role = user.rolename?.toLowerCase()
    if (!allowedRoles.includes(role)) {
      return <Navigate to={getHomeByRole(role)} replace />
    }
  }

  return children
}

export default ProtectedRoute
