import { getPool, sql } from '../config/db.js'

const VALID_BREAK_TYPES = ['LUNCH', 'BREAK']

const handleAttendanceError = (err, res, next) => {
  const msg = err?.message || ''
  const lower = msg.toLowerCase()

  if (
    lower.includes('already working') ||
    lower.includes('already on a break') ||
    lower.includes('no active session') ||
    lower.includes('please punch in first')
  ) {
    return res.status(409).json({ message: msg })
  }
  if (
    lower.includes('invalid break type') ||
    lower.includes('invalid year or month')
  ) {
    return res.status(400).json({ message: msg })
  }
  if (lower.includes('not found')) {
    return res.status(404).json({ message: msg })
  }
  return next(err)
}

const formatTodayPayload = (recordsets = []) => ({
  today: recordsets[0]?.[0] || null,
  logs: recordsets[1] || [],
})

export const getTodayAttendance = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'TODAY')
      .input('userid', sql.Int, req.user.id)
      .execute('dbo.sp_attendance')

    res.json(formatTodayPayload(result.recordsets))
  } catch (err) {
    handleAttendanceError(err, res, next)
  }
}

// Note: Time comes strictly from SQL Server GETDATE() (no client timestamps accepted)
export const punchIn = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'PUNCH_IN')
      .input('userid', sql.Int, req.user.id)
      .execute('dbo.sp_attendance')

    res.status(201).json({
      message: 'Working session started',
      ...formatTodayPayload(result.recordsets),
    })
  } catch (err) {
    handleAttendanceError(err, res, next)
  }
}

// Note: Only accepts break type ('LUNCH' | 'BREAK'). Time comes strictly from SQL Server GETDATE().
export const startBreak = async (req, res, next) => {
  try {
    const logType = String(req.body?.type || '').trim().toUpperCase()
    if (!VALID_BREAK_TYPES.includes(logType)) {
      return res
        .status(400)
        .json({ message: 'Invalid break type. Use LUNCH or BREAK.' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'START_BREAK')
      .input('userid', sql.Int, req.user.id)
      .input('logtype', sql.NVarChar(20), logType)
      .execute('dbo.sp_attendance')

    res.status(201).json({
      message: logType === 'LUNCH' ? 'Lunch break started' : 'Break started',
      ...formatTodayPayload(result.recordsets),
    })
  } catch (err) {
    handleAttendanceError(err, res, next)
  }
}

// Note: Time comes strictly from SQL Server GETDATE() (no client timestamps accepted)
export const punchOut = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'PUNCH_OUT')
      .input('userid', sql.Int, req.user.id)
      .execute('dbo.sp_attendance')

    res.json({
      message: 'Punched out successfully',
      ...formatTodayPayload(result.recordsets),
    })
  } catch (err) {
    handleAttendanceError(err, res, next)
  }
}

export const getLast7DaysAttendance = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'LAST_7_DAYS')
      .input('userid', sql.Int, req.user.id)
      .execute('dbo.sp_attendance')

    const dayRows = result.recordsets[0] || []
    const allLogs = result.recordsets[1] || []

    const logsByDate = new Map()
    for (const log of allLogs) {
      const key = log.attendancedate
      if (!logsByDate.has(key)) logsByDate.set(key, [])
      logsByDate.get(key).push(log)
    }

    const days = dayRows.map((day) => ({
      ...day,
      logs: logsByDate.get(day.attendancedate) || [],
    }))

    res.json({ days })
  } catch (err) {
    handleAttendanceError(err, res, next)
  }
}

export const getMonthlyReport = async (req, res, next) => {
  try {
    const rawYear = req.query.year ? Number(req.query.year) : null
    const rawMonth = req.query.month ? Number(req.query.month) : null

    if (
      rawYear !== null &&
      (!Number.isInteger(rawYear) || rawYear < 2000 || rawYear > 2100)
    ) {
      return res.status(400).json({ message: 'Invalid year' })
    }
    if (
      rawMonth !== null &&
      (!Number.isInteger(rawMonth) || rawMonth < 1 || rawMonth > 12)
    ) {
      return res.status(400).json({ message: 'Invalid month (use 1-12)' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'MONTHLY_REPORT')
      .input('userid', sql.Int, req.user.id)
      .input('year', sql.Int, rawYear)
      .input('month', sql.Int, rawMonth)
      .execute('dbo.sp_attendance')

    const summary = result.recordsets[0]?.[0] || null
    const dayRows = result.recordsets[1] || []
    const allLogs = result.recordsets[2] || []
    const leaves = result.recordsets[3] || []

    const logsByDate = new Map()
    for (const log of allLogs) {
      const key = log.attendancedate
      if (!logsByDate.has(key)) logsByDate.set(key, [])
      logsByDate.get(key).push(log)
    }

    const days = dayRows.map((day) => ({
      ...day,
      logs: logsByDate.get(day.attendancedate) || [],
    }))

    res.json({ summary, days, logs: allLogs, leaves })
  } catch (err) {
    handleAttendanceError(err, res, next)
  }
}

const parseOptionalFilterInt = (raw, allowMinusOne = false) => {
  if (raw === undefined || raw === null || raw === '' || raw === 'all') return null
  const num = Number(raw)
  if (allowMinusOne && num === -1) return -1
  return Number.isInteger(num) && num > 0 ? num : null
}

export const getHrDailyReport = async (req, res, next) => {
  try {
    const rawDate = req.query.date ? String(req.query.date).trim().slice(0, 10) : null
    if (rawDate && !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      return res.status(400).json({ message: 'Invalid date format (use YYYY-MM-DD)' })
    }

    const departmentId = parseOptionalFilterInt(req.query.departmentId, true)
    const userId = parseOptionalFilterInt(req.query.userId, false)
    const search = req.query.search ? String(req.query.search).trim() : null

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'HR_DAILY_REPORT')
      .input('date', sql.Date, rawDate || null)
      .input('departmentid', sql.Int, departmentId)
      .input('userid', sql.Int, userId)
      .input('search', sql.NVarChar(100), search || null)
      .execute('dbo.sp_attendance')

    const rows = result.recordsets[0] || []
    const allLogs = result.recordsets[1] || []

    const logsByUser = new Map()
    for (const log of allLogs) {
      if (!logsByUser.has(log.userid)) logsByUser.set(log.userid, [])
      logsByUser.get(log.userid).push(log)
    }

    const employees = rows.map((row) => ({
      ...row,
      logs: logsByUser.get(row.userid) || [],
    }))

    res.json({
      date: rows[0]?.attendancedate || rawDate || null,
      todaydate: rows[0]?.todaydate || null,
      servernow: rows[0]?.servernow || null,
      employees,
    })
  } catch (err) {
    handleAttendanceError(err, res, next)
  }
}

export const getHrMonthlyReport = async (req, res, next) => {
  try {
    const rawYear = req.query.year ? Number(req.query.year) : null
    const rawMonth = req.query.month ? Number(req.query.month) : null

    if (
      rawYear !== null &&
      (!Number.isInteger(rawYear) || rawYear < 2000 || rawYear > 2100)
    ) {
      return res.status(400).json({ message: 'Invalid year' })
    }
    if (
      rawMonth !== null &&
      (!Number.isInteger(rawMonth) || rawMonth < 1 || rawMonth > 12)
    ) {
      return res.status(400).json({ message: 'Invalid month (use 1-12)' })
    }

    const departmentId = parseOptionalFilterInt(req.query.departmentId, true)
    const userId = parseOptionalFilterInt(req.query.userId, false)
    const search = req.query.search ? String(req.query.search).trim() : null

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'HR_MONTHLY_REPORT')
      .input('year', sql.Int, rawYear)
      .input('month', sql.Int, rawMonth)
      .input('departmentid', sql.Int, departmentId)
      .input('userid', sql.Int, userId)
      .input('search', sql.NVarChar(100), search || null)
      .execute('dbo.sp_attendance')

    const meta = result.recordsets[0]?.[0] || null
    const summaries = result.recordsets[1] || []
    const matrixRows = result.recordsets[2] || []
    const allLogs = result.recordsets[3] || []

    const logsByKey = new Map()
    for (const log of allLogs) {
      const key = `${log.userid}|${log.attendancedate}`
      if (!logsByKey.has(key)) logsByKey.set(key, [])
      logsByKey.get(key).push(log)
    }

    const daysByUser = new Map()
    for (const cell of matrixRows) {
      const key = `${cell.userid}|${cell.attendancedate}`
      const enriched = { ...cell, logs: logsByKey.get(key) || [] }
      if (!daysByUser.has(cell.userid)) daysByUser.set(cell.userid, [])
      daysByUser.get(cell.userid).push(enriched)
    }

    const employees = summaries.map((emp) => ({
      ...emp,
      days: daysByUser.get(emp.userid) || [],
    }))

    res.json({ meta, employees })
  } catch (err) {
    handleAttendanceError(err, res, next)
  }
}
