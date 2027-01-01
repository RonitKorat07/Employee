import { Router } from 'express'
import {
  applyLeave,
  approveLeave,
  cancelLeave,
  getAllLeaves,
  getLeaveById,
  getMyLeaves,
  hrCreateLeave,
  rejectLeave,
} from '../controllers/leaveController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { allowRoles } from '../middleware/roleMiddleware.js'

const router = Router()

// Employee routes (authenticated user)
router.post('/', authMiddleware, applyLeave)
router.get('/my', authMiddleware, getMyLeaves)
router.patch('/:id/cancel', authMiddleware, cancelLeave)

// HR-only routes
router.post('/hr-create', authMiddleware, allowRoles('hr'), hrCreateLeave)
router.get('/', authMiddleware, allowRoles('hr'), getAllLeaves)
router.patch('/:id/approve', authMiddleware, allowRoles('hr'), approveLeave)
router.patch('/:id/reject', authMiddleware, allowRoles('hr'), rejectLeave)

// Shared leave details (owner or HR)
router.get('/:id', authMiddleware, getLeaveById)

export default router
