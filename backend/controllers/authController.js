import crypto from 'crypto'
import { getPool, sql } from '../config/db.js'
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../utils/token.js'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

const verifyPassword = (password, storedHash) => {
  const [salt, key] = storedHash.split(':')
  const derived = crypto.scryptSync(password, salt, 64)
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), derived)
}

export const signup = async (req, res, next) => {
  try {
    const { name, email, password, dob } = req.body

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ message: 'Name, email, and password are required' })
    }

    const cleanName = String(name).trim()
    const cleanEmail = String(email).trim().toLowerCase()

    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' })
    }

    if (String(password).length < 6) {
      return res
        .status(400)
        .json({ message: 'Password must be at least 6 characters long' })
    }

    const hashedPassword = hashPassword(password)

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'SIGNUP')
      .input('name', sql.NVarChar(100), cleanName)
      .input('email', sql.NVarChar(150), cleanEmail)
      .input('password', sql.NVarChar(255), hashedPassword)
      .input('dob', sql.Date, dob || null)
      .execute('dbo.sp_user')

    res.status(201).json({
      message: 'Signup successful',
      user: result.recordset[0],
    })
  } catch (err) {
    if (err.message && err.message.toLowerCase().includes('email already exists')) {
      return res.status(409).json({ message: 'Email already exists' })
    }
    next(err)
  }
}

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' })
    }

    const cleanEmail = String(email).trim().toLowerCase()
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' })
    }

    const pool = getPool()
    const result = await pool
      .request()
      .input('qtype', sql.NVarChar(50), 'LOGIN')
      .input('email', sql.NVarChar(150), cleanEmail)
      .execute('dbo.sp_user')

    const user = result.recordset[0]
    if (!user || !verifyPassword(password, user.password)) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }

    const accessToken = generateAccessToken(user)
    const refreshToken = generateRefreshToken(user.id)

    await pool
      .request()
      .input('qtype', sql.NVarChar(50), 'SAVE_REFRESH_TOKEN')
      .input('id', sql.Int, user.id)
      .input('refreshtoken', sql.NVarChar(500), refreshToken)
      .execute('dbo.sp_user')

    const { password: _, ...safeUser } = user

    res.json({
      message: 'Login successful',
      accessToken,
      refreshToken,
      user: safeUser,
    })
  } catch (err) {
    next(err)
  }
}

export const refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body

    if (!refreshToken) {
      return res.status(400).json({ message: 'Refresh token is required' })
    }

    let decoded
    try {
      decoded = verifyRefreshToken(refreshToken)
    } catch {
      return res.status(401).json({ message: 'Invalid or expired refresh token' })
    }

    if (decoded.type !== 'refresh' || !decoded.id) {
      return res.status(401).json({ message: 'Invalid refresh token' })
    }

    const pool = getPool()
    const result = await pool
      .request()
      .input('qtype', sql.NVarChar(50), 'GET_REFRESH_TOKEN')
      .input('id', sql.Int, decoded.id)
      .execute('dbo.sp_user')

    const user = result.recordset[0]
    if (!user || !user.refreshtoken) {
      return res.status(401).json({ message: 'Refresh token revoked' })
    }

    if (refreshToken !== user.refreshtoken) {
      return res.status(401).json({ message: 'Refresh token mismatch' })
    }

    // Generate new access token + rotate refresh token
    const newAccessToken = generateAccessToken(user)
    const newRefreshToken = generateRefreshToken(user.id)

    await pool
      .request()
      .input('qtype', sql.NVarChar(50), 'SAVE_REFRESH_TOKEN')
      .input('id', sql.Int, user.id)
      .input('refreshtoken', sql.NVarChar(500), newRefreshToken)
      .execute('dbo.sp_user')

    res.json({
      message: 'Token refreshed successfully',
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    })
  } catch (err) {
    next(err)
  }
}

export const logout = async (req, res, next) => {
  try {
    await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'LOGOUT')
      .input('id', sql.Int, req.user.id)
      .execute('dbo.sp_user')

    res.json({ message: 'Logged out successfully' })
  } catch (err) {
    next(err)
  }
}
