import { Router } from 'express'
import {
  createHoliday,
  deleteHoliday,
  getHolidays,
  updateHoliday,
} from '../controllers/holidayController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { allowRoles } from '../middleware/roleMiddleware.js'

const router = Router()

// HR and Employee can view holidays
router.get('/', authMiddleware, getHolidays)

// Only HR can manage holidays
router.post('/', authMiddleware, allowRoles('hr'), createHoliday)
router.put('/:id', authMiddleware, allowRoles('hr'), updateHoliday)
router.delete('/:id', authMiddleware, allowRoles('hr'), deleteHoliday)

export default router
