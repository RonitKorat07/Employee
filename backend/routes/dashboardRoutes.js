import { Router } from 'express'
import {
  getEmployeeDashboard,
  getHrDashboard,
} from '../controllers/dashboardController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { allowRoles } from '../middleware/roleMiddleware.js'

const router = Router()

router.get('/hr', authMiddleware, allowRoles('hr'), getHrDashboard)
router.get('/employee', authMiddleware, allowRoles('employee'), getEmployeeDashboard)

export default router
