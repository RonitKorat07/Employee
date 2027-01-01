import { getPool, sql } from '../config/db.js'

export const getHrDashboard = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'HR')
      .execute('dbo.sp_dashboard')

    res.json({
      summary: result.recordsets[0]?.[0] || null,
      upcomingHolidays: result.recordsets[1] || [],
      upcomingBirthdays: result.recordsets[2] || [],
    })
  } catch (err) {
    next(err)
  }
}

export const getEmployeeDashboard = async (req, res, next) => {
  try {
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'EMPLOYEE')
      .input('userid', sql.Int, req.user.id)
      .execute('dbo.sp_dashboard')

    res.json({
      summary: result.recordsets[0]?.[0] || null,
      upcomingHolidays: result.recordsets[1] || [],
      upcomingBirthdays: result.recordsets[2] || [],
    })
  } catch (err) {
    if (err?.message?.toLowerCase().includes('not found')) {
      return res.status(404).json({ message: err.message })
    }
    next(err)
  }
}
