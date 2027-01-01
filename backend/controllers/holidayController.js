import { getPool, sql } from '../config/db.js'

const VALID_TYPES = ['Public', 'Optional', 'Company']

export const getHolidays = async (req, res, next) => {
  try {
    const year = req.query.year ? Number(req.query.year) : null

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'SELECT')
      .input('year', sql.Int, Number.isInteger(year) && year > 0 ? year : null)
      .execute('dbo.sp_holiday')

    res.json({ holidays: result.recordset })
  } catch (err) {
    next(err)
  }
}

export const createHoliday = async (req, res, next) => {
  try {
    const { title, fromdate, todate, type, description } = req.body

    if (!title || !fromdate) {
      return res
        .status(400)
        .json({ message: 'Title and from date are required' })
    }

    const finalToDate = todate || fromdate
    if (finalToDate < fromdate) {
      return res
        .status(400)
        .json({ message: 'To date cannot be earlier than from date' })
    }

    const cleanType = VALID_TYPES.includes(type) ? type : 'Public'

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'INSERT_UPDATE')
      .input('id', sql.Int, 0)
      .input('title', sql.NVarChar(150), String(title).trim())
      .input('fromdate', sql.Date, fromdate)
      .input('todate', sql.Date, finalToDate)
      .input('type', sql.NVarChar(50), cleanType)
      .input('description', sql.NVarChar(300), description ? String(description).trim() : null)
      .input('isactive', sql.Bit, 1)
      .input('createdby', sql.Int, req.user?.id || null)
      .execute('dbo.sp_holiday')

    res.status(201).json({
      message: 'Holiday added successfully',
      holiday: result.recordset[0],
    })
  } catch (err) {
    next(err)
  }
}

export const updateHoliday = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid holiday id' })
    }

    const { title, fromdate, todate, type, description } = req.body
    if (!title || !fromdate) {
      return res
        .status(400)
        .json({ message: 'Title and from date are required' })
    }

    const finalToDate = todate || fromdate
    if (finalToDate < fromdate) {
      return res
        .status(400)
        .json({ message: 'To date cannot be earlier than from date' })
    }

    const cleanType = VALID_TYPES.includes(type) ? type : 'Public'

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'INSERT_UPDATE')
      .input('id', sql.Int, id)
      .input('title', sql.NVarChar(150), String(title).trim())
      .input('fromdate', sql.Date, fromdate)
      .input('todate', sql.Date, finalToDate)
      .input('type', sql.NVarChar(50), cleanType)
      .input('description', sql.NVarChar(300), description ? String(description).trim() : null)
      .input('isactive', sql.Bit, 1)
      .execute('dbo.sp_holiday')

    res.json({
      message: 'Holiday updated successfully',
      holiday: result.recordset[0],
    })
  } catch (err) {
    if (err.message && err.message.toLowerCase().includes('holiday not found')) {
      return res.status(404).json({ message: 'Holiday not found' })
    }
    next(err)
  }
}

export const deleteHoliday = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid holiday id' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'DELETE')
      .input('id', sql.Int, id)
      .execute('dbo.sp_holiday')

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: 'Holiday not found' })
    }

    res.json({
      message: 'Holiday deleted successfully',
      id,
    })
  } catch (err) {
    next(err)
  }
}
