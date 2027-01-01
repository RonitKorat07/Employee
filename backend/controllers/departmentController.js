import { getPool, sql } from '../config/db.js'

const isPositiveInt = (value) => Number.isInteger(value) && value > 0

const handleDepartmentError = (err, res, next) => {
  const msg = err?.message || ''
  const lower = msg.toLowerCase()

  if (lower.includes('already exists')) {
    return res.status(409).json({ message: msg })
  }
  if (lower.includes('cannot delete department')) {
    return res.status(409).json({ message: msg })
  }
  if (lower.includes('not found')) {
    return res.status(404).json({ message: msg })
  }
  if (lower.includes('is required')) {
    return res.status(400).json({ message: msg })
  }
  return next(err)
}

export const getDepartments = async (req, res, next) => {
  try {
    const includeInactive =
      String(req.query.includeInactive ?? 'true').toLowerCase() !== 'false'

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'SELECT')
      .input('includeinactive', sql.Bit, includeInactive ? 1 : 0)
      .execute('dbo.sp_department')

    res.json({ departments: result.recordset })
  } catch (err) {
    next(err)
  }
}

export const createDepartment = async (req, res, next) => {
  try {
    const cleanName = String(req.body?.name || '').trim()
    const cleanDesc = req.body?.description
      ? String(req.body.description).trim()
      : null
    const isActive = req.body?.isactive === undefined ? true : Boolean(req.body.isactive)

    if (!cleanName) {
      return res.status(400).json({ message: 'Department name is required' })
    }
    if (cleanName.length > 100) {
      return res
        .status(400)
        .json({ message: 'Department name must be 100 characters or fewer' })
    }
    if (cleanDesc && cleanDesc.length > 300) {
      return res
        .status(400)
        .json({ message: 'Description must be 300 characters or fewer' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'INSERT_UPDATE')
      .input('id', sql.Int, 0)
      .input('name', sql.NVarChar(100), cleanName)
      .input('description', sql.NVarChar(300), cleanDesc)
      .input('isactive', sql.Bit, isActive ? 1 : 0)
      .execute('dbo.sp_department')

    res.status(201).json({
      message: 'Department created successfully',
      department: result.recordset[0],
    })
  } catch (err) {
    handleDepartmentError(err, res, next)
  }
}

export const updateDepartment = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!isPositiveInt(id)) {
      return res.status(400).json({ message: 'Invalid department id' })
    }

    const cleanName = String(req.body?.name || '').trim()
    const cleanDesc = req.body?.description
      ? String(req.body.description).trim()
      : null
    const isActive = req.body?.isactive === undefined ? null : Boolean(req.body.isactive)

    if (!cleanName) {
      return res.status(400).json({ message: 'Department name is required' })
    }
    if (cleanName.length > 100) {
      return res
        .status(400)
        .json({ message: 'Department name must be 100 characters or fewer' })
    }
    if (cleanDesc && cleanDesc.length > 300) {
      return res
        .status(400)
        .json({ message: 'Description must be 300 characters or fewer' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'INSERT_UPDATE')
      .input('id', sql.Int, id)
      .input('name', sql.NVarChar(100), cleanName)
      .input('description', sql.NVarChar(300), cleanDesc)
      .input('isactive', sql.Bit, isActive === null ? null : isActive ? 1 : 0)
      .execute('dbo.sp_department')

    res.json({
      message: 'Department updated successfully',
      department: result.recordset[0],
    })
  } catch (err) {
    handleDepartmentError(err, res, next)
  }
}

export const deleteDepartment = async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!isPositiveInt(id)) {
      return res.status(400).json({ message: 'Invalid department id' })
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'DELETE')
      .input('id', sql.Int, id)
      .execute('dbo.sp_department')

    if (!result.recordset.length) {
      return res.status(404).json({ message: 'Department not found' })
    }

    res.json({
      message: 'Department deleted successfully',
      id,
    })
  } catch (err) {
    handleDepartmentError(err, res, next)
  }
}
