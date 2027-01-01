import { getPool, sql } from '../config/db.js'

const VALID_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']

const isPositiveInt = (value) => Number.isInteger(value) && value > 0

const mapLeaveErrorStatus = (message = '') => {
  const lower = message.toLowerCase()
  if (lower.includes('not found')) return 404
  if (lower.includes('only cancel your own')) return 403
  if (
    lower.includes('overlapping') ||
    lower.includes('only pending')
  ) {
    return 409
  }
  if (
    lower.includes('required') ||
    lower.includes('invalid') ||
    lower.includes('cannot be earlier')
  ) {
    return 400
  }
  return null
}

const handleLeaveError = (err, res, next) => {
  const status = mapLeaveErrorStatus(err?.message)
  if (status) {
    return res.status(status).json({ message: err.message })
  }
  return next(err)
}

export const getLeaveTypes = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'SELECT')
      .execute('dbo.sp_leave_type')

    res.json({ leaveTypes: result.recordset })
  } catch (err) {
    next(err)
  }
}

export const applyLeave = async (req, res, next) => {
  try {
    const userId = req.user.id
    const leaveTypeId = Number(req.body.leaveTypeId)
    const { fromDate, toDate, reason, note } = req.body

    if (!isPositiveInt(leaveTypeId) || !fromDate || !toDate || !reason?.trim()) {
      return res.status(400).json({
        message: 'Leave type, from date, to date, and reason are required',
      })
    }

    if (toDate < fromDate) {
      return res
        .status(400)
        .json({ message: 'To date cannot be earlier than from date' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'APPLY')
      .input('userid', sql.Int, userId)
      .input('leavetypeid', sql.Int, leaveTypeId)
      .input('fromdate', sql.Date, fromDate)
      .input('todate', sql.Date, toDate)
      .input('reason', sql.NVarChar(500), String(reason).trim())
      .input('note', sql.NVarChar(500), note?.trim() ? String(note).trim() : null)
      .execute('dbo.sp_leave')

    res.status(201).json({
      message: 'Leave request submitted successfully',
      leave: result.recordset[0],
    })
  } catch (err) {
    handleLeaveError(err, res, next)
  }
}

export const getMyLeaves = async (req, res, next) => {
  try {
    const userId = req.user.id
    const statusParam = req.query.status ? String(req.query.status).toUpperCase() : null
    const status = statusParam && VALID_STATUSES.includes(statusParam) ? statusParam : null
    const leaveTypeId = req.query.leaveTypeId ? Number(req.query.leaveTypeId) : null

    const pool = getPool()
    const [leavesResult, summaryResult] = await Promise.all([
      pool
        .request()
        .input('qtype', sql.NVarChar(50), 'MY_LEAVES')
        .input('userid', sql.Int, userId)
        .input('status', sql.NVarChar(20), status)
        .input('leavetypeid', sql.Int, isPositiveInt(leaveTypeId) ? leaveTypeId : null)
        .execute('dbo.sp_leave'),
      pool
        .request()
        .input('qtype', sql.NVarChar(50), 'SUMMARY')
        .input('userid', sql.Int, userId)
        .execute('dbo.sp_leave'),
    ])

    res.json({
      leaves: leavesResult.recordset,
      summary: summaryResult.recordset[0],
    })
  } catch (err) {
    next(err)
  }
}

export const getAllLeaves = async (req, res, next) => {
  try {
    const userId = req.query.userId ? Number(req.query.userId) : null
    const rawDept = req.query.departmentId
    const parsedDept =
      rawDept !== undefined && rawDept !== '' && rawDept !== 'all'
        ? Number(rawDept)
        : null
    const departmentId =
      parsedDept === -1 || isPositiveInt(parsedDept) ? parsedDept : null
    const leaveTypeId = req.query.leaveTypeId ? Number(req.query.leaveTypeId) : null
    const statusParam = req.query.status ? String(req.query.status).toUpperCase() : null
    const status = statusParam && VALID_STATUSES.includes(statusParam) ? statusParam : null
    const fromDate = req.query.fromDate || null
    const toDate = req.query.toDate || null
    const search = req.query.search ? String(req.query.search).trim() : null

    const pool = getPool()
    const [leavesResult, summaryResult] = await Promise.all([
      pool
        .request()
        .input('qtype', sql.NVarChar(50), 'SELECT_ALL')
        .input('userid', sql.Int, isPositiveInt(userId) ? userId : null)
        .input('departmentid', sql.Int, departmentId)
        .input('leavetypeid', sql.Int, isPositiveInt(leaveTypeId) ? leaveTypeId : null)
        .input('status', sql.NVarChar(20), status)
        .input('fromdate', sql.Date, fromDate)
        .input('todate', sql.Date, toDate)
        .input('search', sql.NVarChar(100), search || null)
        .execute('dbo.sp_leave'),
      pool
        .request()
        .input('qtype', sql.NVarChar(50), 'SUMMARY')
        .execute('dbo.sp_leave'),
    ])

    res.json({
      leaves: leavesResult.recordset,
      summary: summaryResult.recordset[0],
    })
  } catch (err) {
    next(err)
  }
}

export const getLeaveById = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!isPositiveInt(id)) {
      return res.status(400).json({ message: 'Invalid leave id' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'GET_BY_ID')
      .input('id', sql.Int, id)
      .execute('dbo.sp_leave')

    const leave = result.recordset[0]
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' })
    }

    const isHr = String(req.user?.rolename || '').toLowerCase() === 'hr'
    if (!isHr && Number(leave.userid) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Access denied' })
    }

    res.json({ leave })
  } catch (err) {
    next(err)
  }
}

export const cancelLeave = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!isPositiveInt(id)) {
      return res.status(400).json({ message: 'Invalid leave id' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'CANCEL')
      .input('id', sql.Int, id)
      .input('userid', sql.Int, req.user.id)
      .execute('dbo.sp_leave')

    res.json({
      message: 'Leave request cancelled successfully',
      leave: result.recordset[0],
    })
  } catch (err) {
    handleLeaveError(err, res, next)
  }
}

export const approveLeave = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!isPositiveInt(id)) {
      return res.status(400).json({ message: 'Invalid leave id' })
    }

    const hrReason = req.body?.hrReason?.trim()
      ? String(req.body.hrReason).trim()
      : null

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'APPROVE')
      .input('id', sql.Int, id)
      .input('reviewedby', sql.Int, req.user.id)
      .input('hrreason', sql.NVarChar(500), hrReason)
      .execute('dbo.sp_leave')

    res.json({
      message: 'Leave request approved successfully',
      leave: result.recordset[0],
    })
  } catch (err) {
    handleLeaveError(err, res, next)
  }
}

export const rejectLeave = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!isPositiveInt(id)) {
      return res.status(400).json({ message: 'Invalid leave id' })
    }

    const hrReason = req.body?.hrReason?.trim()
    if (!hrReason) {
      return res.status(400).json({ message: 'Rejection reason is required' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'REJECT')
      .input('id', sql.Int, id)
      .input('reviewedby', sql.Int, req.user.id)
      .input('hrreason', sql.NVarChar(500), String(hrReason).trim())
      .execute('dbo.sp_leave')

    res.json({
      message: 'Leave request rejected successfully',
      leave: result.recordset[0],
    })
  } catch (err) {
    handleLeaveError(err, res, next)
  }
}

export const hrCreateLeave = async (req, res, next) => {
  try {
    const userId = Number(req.body.userId)
    const leaveTypeId = Number(req.body.leaveTypeId)
    const { fromDate, toDate, reason, note, hrReason } = req.body

    if (
      !isPositiveInt(userId) ||
      !isPositiveInt(leaveTypeId) ||
      !fromDate ||
      !toDate ||
      !reason?.trim()
    ) {
      return res.status(400).json({
        message: 'Employee, leave type, from date, to date, and reason are required',
      })
    }

    if (toDate < fromDate) {
      return res
        .status(400)
        .json({ message: 'To date cannot be earlier than from date' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'HR_CREATE')
      .input('userid', sql.Int, userId)
      .input('leavetypeid', sql.Int, leaveTypeId)
      .input('fromdate', sql.Date, fromDate)
      .input('todate', sql.Date, toDate)
      .input('reason', sql.NVarChar(500), String(reason).trim())
      .input('note', sql.NVarChar(500), note?.trim() ? String(note).trim() : null)
      .input('hrreason', sql.NVarChar(500), hrReason?.trim() ? String(hrReason).trim() : null)
      .input('createdby', sql.Int, req.user.id)
      .execute('dbo.sp_leave')

    res.status(201).json({
      message: 'Leave added and approved successfully',
      leave: result.recordset[0],
    })
  } catch (err) {
    handleLeaveError(err, res, next)
  }
}
