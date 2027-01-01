import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'

dotenv.config()

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET
const ACCESS_EXPIRES = process.env.JWT_ACCESS_EXPIRES || '15m'
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET
const REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES || '7d'

export const generateAccessToken = (user) => {
  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    roleid: user.roleid,
    rolename: user.rolename,
  }
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRES })
}

export const generateRefreshToken = (userId) => {
  return jwt.sign(
    { id: userId, type: 'refresh', jti: crypto.randomUUID() },
    REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES },
  )
}

export const verifyAccessToken = (token) => {
  return jwt.verify(token, ACCESS_SECRET)
}

export const verifyRefreshToken = (token) => {
  return jwt.verify(token, REFRESH_SECRET)
}
