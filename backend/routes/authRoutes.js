import { Router } from 'express'
import { login, logout, refresh, signup } from '../controllers/authController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'

const router = Router()

router.post('/signup', signup)
router.post('/login', login)
router.post('/refresh', refresh)
router.post('/logout', authMiddleware, logout)

export default router
