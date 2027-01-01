import { Router } from 'express'
import healthRoutes from './healthRoutes.js'
import authRoutes from './authRoutes.js'
import holidayRoutes from './holidayRoutes.js'
import userRoutes from './userRoutes.js'
import leaveRoutes from './leaveRoutes.js'
import leaveTypeRoutes from './leaveTypeRoutes.js'

const router = Router()

router.use('/health', healthRoutes)
router.use('/auth', authRoutes)
router.use('/holidays', holidayRoutes)
router.use('/users', userRoutes)
router.use('/leaves', leaveRoutes)
router.use('/leave-types', leaveTypeRoutes)

export default router
