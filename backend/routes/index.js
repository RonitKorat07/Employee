import { Router } from 'express'
import healthRoutes from './healthRoutes.js'
import authRoutes from './authRoutes.js'
import holidayRoutes from './holidayRoutes.js'
import departmentRoutes from './departmentRoutes.js'
import userRoutes from './userRoutes.js'
import leaveRoutes from './leaveRoutes.js'
import leaveTypeRoutes from './leaveTypeRoutes.js'
import attendanceRoutes from './attendanceRoutes.js'
import dashboardRoutes from './dashboardRoutes.js'

const router = Router()

router.use('/health', healthRoutes)
router.use('/auth', authRoutes)
router.use('/holidays', holidayRoutes)
router.use('/departments', departmentRoutes)
router.use('/users', userRoutes)
router.use('/leaves', leaveRoutes)
router.use('/leave-types', leaveTypeRoutes)
router.use('/attendance', attendanceRoutes)
router.use('/dashboard', dashboardRoutes)

export default router
