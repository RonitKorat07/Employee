import { Router } from 'express'
import {
  getHrDailyReport,
  getHrMonthlyReport,
  getLast7DaysAttendance,
  getMonthlyReport,
  getTodayAttendance,
  punchIn,
  punchOut,
  startBreak,
} from '../controllers/attendanceController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { allowRoles } from '../middleware/roleMiddleware.js'

const router = Router()

router.get('/today', authMiddleware, getTodayAttendance)
router.get('/last-7-days', authMiddleware, getLast7DaysAttendance)
router.get('/monthly-report', authMiddleware, getMonthlyReport)

// Employee daily punch in / break / punch out (server SQL GETDATE() time only)
router.post('/punch-in', authMiddleware, allowRoles('employee'), punchIn)
router.post('/break', authMiddleware, allowRoles('employee'), startBreak)
router.post('/punch-out', authMiddleware, allowRoles('employee'), punchOut)

// HR attendance reports
router.get('/hr/daily', authMiddleware, allowRoles('hr'), getHrDailyReport)
router.get('/hr/monthly', authMiddleware, allowRoles('hr'), getHrMonthlyReport)

export default router
