import { getPool, sql } from '../config/db.js'
import { generateAccessToken } from '../utils/token.js'

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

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
    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'SELECT')
      .execute('dbo.sp_user')

    res.json({ users: result.recordset })
  } catch (err) {
    next(err)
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

    let cleanDob = null
    if (rawDob !== undefined && rawDob !== null && String(rawDob).trim() !== '') {
      const dobStr = String(rawDob).trim().slice(0, 10)
      if (!DATE_REGEX.test(dobStr)) {
        return res.status(400).json({ message: 'Please enter a valid date of birth' })
      }
      const parsedDob = new Date(`${dobStr}T00:00:00`)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      if (Number.isNaN(parsedDob.getTime()) || parsedDob > today) {
        return res
          .status(400)
          .json({ message: 'Date of birth cannot be in the future' })
      }
      cleanDob = dobStr
    }

    const result = await getPool()
      .request()
      .input('qtype', sql.NVarChar(50), 'UPDATE_PROFILE')
      .input('id', sql.Int, req.user.id)
      .input('name', sql.NVarChar(100), cleanName)
      .input('dob', sql.Date, cleanDob)
      .execute('dbo.sp_user')

    const updatedUser = result.recordset[0]
    const accessToken = generateAccessToken(updatedUser)

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser,
      accessToken,
    })
  } catch (err) {
    if (err.message && err.message.toLowerCase().includes('user not found')) {
      return res.status(404).json({ message: 'User not found' })
    }
    if (err.message && err.message.toLowerCase().includes('name is required')) {
      return res.status(400).json({ message: 'Full name is required' })
    }
    next(err)
  }
}
