import { Router } from 'express'
import { getLeaveTypes } from '../controllers/leaveController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'

const router = Router()

router.get('/', authMiddleware, getLeaveTypes)

export default router
