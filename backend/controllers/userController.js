import { getPool, sql } from '../config/db.js'
import { hashPassword } from '../utils/password.js'
import { generateAccessToken } from '../utils/token.js'

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const isPositiveInt = (value) => Number.isInteger(value) && value > 0

const parseOptionalDate = (rawValue, label = 'date', disallowFuture = false) => {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return { value: null, error: null }
  }
  const dateStr = String(rawValue).trim().slice(0, 10)
  if (!DATE_REGEX.test(dateStr)) {
    return { value: null, error: `Please enter a valid ${label}` }
  }
  const parsed = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) {
    return { value: null, error: `Please enter a valid ${label}` }
  }
  if (disallowFuture) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    if (parsed > today) {
      return { value: null, error: `${label} cannot be in the future` }
    }
  }
  return { value: dateStr, error: null }
}

const mapUserErrorStatus = (message = '') => {
  const lower = message.toLowerCase()
  if (lower.includes('already exists') || lower.includes('already in use')) return 409
  if (lower.includes('not found')) return 404
  if (lower.includes('invalid') || lower.includes('required')) return 400
  return null
}

const handleUserError = (err, res, next) => {
  const status = mapUserErrorStatus(err?.message)
  if (status) {
    return res.status(status).json({ message: err.message })
  }
  return next(err)
}

export const getRoles = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'ROLES')
      .execute('dbo.sp_user')

    res.json({ roles: result.recordset })
  } catch (err) {
    next(err)
  }
}

export const getBirthdays = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'BIRTHDAYS')
      .execute('dbo.sp_user')

    res.json({ birthdays: result.recordset })
  } catch (err) {
    next(err)
  }
}

export const getUsers = async (req, res, next) => {
  try {
    const rawDept = req.query.departmentId
    let departmentId = null
    if (rawDept !== undefined && rawDept !== '' && rawDept !== 'all') {
      const parsedDept = Number(rawDept)
      if (parsedDept === -1 || isPositiveInt(parsedDept)) {
        departmentId = parsedDept
      }
    }

    const rawRole = req.query.roleId
    const parsedRole =
      rawRole !== undefined && rawRole !== '' && rawRole !== 'all'
        ? Number(rawRole)
        : null
    const roleId = isPositiveInt(parsedRole) ? parsedRole : null

    const rawActive = req.query.isActive
    let filterActive = null
    if (rawActive === 'true' || rawActive === '1') filterActive = 1
    if (rawActive === 'false' || rawActive === '0') filterActive = 0

    const search = req.query.search ? String(req.query.search).trim() : null

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'SELECT')
      .input('departmentid', sql.Int, departmentId)
      .input('roleid', sql.Int, roleId)
      .input('filteractive', sql.Bit, filterActive)
      .input('search', sql.NVarChar(100), search || null)
      .execute('dbo.sp_user')

    res.json({ users: result.recordset })
  } catch (err) {
    next(err)
  }
}

export const createUser = async (req, res, next) => {
  try {
    const cleanName = String(req.body?.name || '').trim()
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase()
    const password = String(req.body?.password || '')
    const roleId = req.body?.roleid ? Number(req.body.roleid) : null
    const rawDeptId = req.body?.departmentid
    const departmentId =
      rawDeptId !== undefined && rawDeptId !== null && rawDeptId !== ''
        ? Number(rawDeptId)
        : null
    const isActive = req.body?.isactive === undefined ? true : Boolean(req.body.isactive)

    if (!cleanName || !cleanEmail || !password) {
      return res
        .status(400)
        .json({ message: 'Name, email, and password are required' })
    }
    if (cleanName.length > 100) {
      return res
        .status(400)
        .json({ message: 'Full name must be 100 characters or fewer' })
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' })
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: 'Password must be at least 6 characters long' })
    }
    if (roleId !== null && !isPositiveInt(roleId)) {
      return res.status(400).json({ message: 'Invalid role selected' })
    }
    if (departmentId !== null && !isPositiveInt(departmentId)) {
      return res.status(400).json({ message: 'Invalid department selected' })
    }

    const dobParsed = parseOptionalDate(req.body?.dob, 'Date of birth', true)
    if (dobParsed.error) {
      return res.status(400).json({ message: dobParsed.error })
    }

    const joiningParsed = parseOptionalDate(req.body?.joiningdate, 'Joining date', false)
    if (joiningParsed.error) {
      return res.status(400).json({ message: joiningParsed.error })
    }

    const hashedPassword = hashPassword(password)

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'HR_CREATE')
      .input('name', sql.NVarChar(100), cleanName)
      .input('email', sql.NVarChar(150), cleanEmail)
      .input('password', sql.NVarChar(255), hashedPassword)
      .input('roleid', sql.Int, roleId)
      .input('departmentid', sql.Int, departmentId)
      .input('joiningdate', sql.Date, joiningParsed.value)
      .input('dob', sql.Date, dobParsed.value)
      .input('isactive', sql.Bit, isActive ? 1 : 0)
      .execute('dbo.sp_user')

    res.status(201).json({
      message: 'Employee added successfully',
      user: result.recordset[0],
    })
  } catch (err) {
    handleUserError(err, res, next)
  }
}

export const updateUser = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!isPositiveInt(id)) {
      return res.status(400).json({ message: 'Invalid user id' })
    }

    const cleanName = String(req.body?.name || '').trim()
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase()
    const rawRoleId = req.body?.roleid
    const roleId =
      rawRoleId !== undefined && rawRoleId !== null && rawRoleId !== ''
        ? Number(rawRoleId)
        : null

    const hasDepartmentField = Object.prototype.hasOwnProperty.call(
      req.body || {},
      'departmentid',
    )
    const rawDeptId = req.body?.departmentid
    const departmentId =
      rawDeptId !== undefined && rawDeptId !== null && rawDeptId !== '' && Number(rawDeptId) > 0
        ? Number(rawDeptId)
        : null

    const isActive =
      req.body?.isactive === undefined ? null : Boolean(req.body.isactive)

    if (!cleanName || !cleanEmail) {
      return res.status(400).json({ message: 'Name and email are required' })
    }
    if (cleanName.length > 100) {
      return res
        .status(400)
        .json({ message: 'Full name must be 100 characters or fewer' })
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' })
    }
    if (roleId !== null && !isPositiveInt(roleId)) {
      return res.status(400).json({ message: 'Invalid role selected' })
    }
    if (
      hasDepartmentField &&
      rawDeptId !== null &&
      rawDeptId !== '' &&
      Number(rawDeptId) !== 0 &&
      !isPositiveInt(Number(rawDeptId))
    ) {
      return res.status(400).json({ message: 'Invalid department selected' })
    }
    if (isActive === false && id === Number(req.user.id)) {
      return res
        .status(400)
        .json({ message: 'You cannot deactivate your own account' })
    }

    const dobParsed = parseOptionalDate(req.body?.dob, 'Date of birth', true)
    if (dobParsed.error) {
      return res.status(400).json({ message: dobParsed.error })
    }

    const joiningParsed = parseOptionalDate(req.body?.joiningdate, 'Joining date', false)
    if (joiningParsed.error) {
      return res.status(400).json({ message: joiningParsed.error })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'UPDATE')
      .input('id', sql.Int, id)
      .input('name', sql.NVarChar(100), cleanName)
      .input('email', sql.NVarChar(150), cleanEmail)
      .input('roleid', sql.Int, roleId)
      .input('departmentid', sql.Int, departmentId)
      .input('joiningdate', sql.Date, joiningParsed.value)
      .input('dob', sql.Date, dobParsed.value)
      .input('isactive', sql.Bit, isActive === null ? null : isActive ? 1 : 0)
      .input('updatedepartment', sql.Bit, hasDepartmentField ? 1 : 0)
      .input('updateextras', sql.Bit, 1)
      .execute('dbo.sp_user')

    res.json({
      message: 'Employee updated successfully',
      user: result.recordset[0],
    })
  } catch (err) {
    handleUserError(err, res, next)
  }
}

export const toggleUserStatus = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!isPositiveInt(id)) {
      return res.status(400).json({ message: 'Invalid user id' })
    }

    if (typeof req.body?.isactive !== 'boolean') {
      return res.status(400).json({ message: 'isactive boolean is required' })
    }

    if (req.body.isactive === false && id === Number(req.user.id)) {
      return res
        .status(400)
        .json({ message: 'You cannot deactivate your own account' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'TOGGLE_STATUS')
      .input('id', sql.Int, id)
      .input('isactive', sql.Bit, req.body.isactive ? 1 : 0)
      .execute('dbo.sp_user')

    res.json({
      message: req.body.isactive
        ? 'Employee activated successfully'
        : 'Employee deactivated successfully',
      user: result.recordset[0],
    })
  } catch (err) {
    handleUserError(err, res, next)
  }
}

export const getMyProfile = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'SELECT')
      .input('id', sql.Int, req.user.id)
      .execute('dbo.sp_user')

    const user = result.recordset[0]
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    res.json({ user })
  } catch (err) {
    next(err)
  }
}

export const updateMyProfile = async (req, res, next) => {
  try {
    const cleanName = String(req.body?.name || '').trim()
    const rawDob = req.body?.dob

    if (!cleanName) {
      return res.status(400).json({ message: 'Full name is required' })
    }

    if (cleanName.length > 100) {
      return res
        .status(400)
        .json({ message: 'Full name must be 100 characters or fewer' })
    }

    const dobParsed = parseOptionalDate(rawDob, 'Date of birth', true)
    if (dobParsed.error) {
      return res.status(400).json({ message: dobParsed.error })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'UPDATE_PROFILE')
      .input('id', sql.Int, req.user.id)
      .input('name', sql.NVarChar(100), cleanName)
      .input('dob', sql.Date, dobParsed.value)
      .execute('dbo.sp_user')

    const updatedUser = result.recordset[0]
    const accessToken = generateAccessToken(updatedUser)

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser,
      accessToken,
    })
  } catch (err) {
    handleUserError(err, res, next)
  }
}
