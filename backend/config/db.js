import sql from 'mssql'
import dotenv from 'dotenv'

dotenv.config()

const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  port: Number(process.env.DB_PORT) || 1433,
  database: process.env.DB_NAME,
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
}

let pool = null

export const connectDB = async () => {
  if (pool && pool.connected) return pool

  pool = await new sql.ConnectionPool(dbConfig).connect()

  pool.on('error', (err) => {
    console.error('SQL Pool Error:', err.message)
  })

  console.log('SQL Server pool connected!')
  return pool
}

export const getPool = () => {
  if (!pool || !pool.connected) {
    throw new Error('Database pool is not connected')
  }
  return pool
}

export { sql }
