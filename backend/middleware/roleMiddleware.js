export const allowRoles = (...roles) => {
  const allowed = roles.map((r) => r.toLowerCase())

  return (req, res, next) => {
    const userRole = req.user?.rolename?.toLowerCase()

    if (!userRole || !allowed.includes(userRole)) {
      return res.status(403).json({
        message: 'Access denied. You do not have permission for this action.',
      })
    }

    next()
  }
}
