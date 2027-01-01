import { getPool } from '../config/db.js'

export const getHealth = async (req, res, next) => {
  try {
    await getPool().request().query('SELECT 1 AS ok')
    res.json({
      status: 'ok',
      database: 'connected',
      message: 'Backend and SQL Server connected!',
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    next(err)
  }
}
