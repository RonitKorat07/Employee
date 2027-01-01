import { verifyAccessToken } from '../utils/token.js'

export const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Access token required' })
  }

  const token = authHeader.split(' ')[1]

  try {
    req.user = verifyAccessToken(token)
    next()
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        code: 'TOKEN_EXPIRED',
        message: 'Access token expired',
      })
    }
    return res.status(401).json({ message: 'Invalid access token' })
  }
}
