import crypto from 'crypto'

export const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export const verifyPassword = (password, storedHash) => {
  const [salt, key] = storedHash.split(':')
  const derived = crypto.scryptSync(password, salt, 64)
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), derived)
}
