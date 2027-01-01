import { Router } from 'express'
import {
  createUser,
  getBirthdays,
  getMyProfile,
  getRoles,
  getUsers,
  toggleUserStatus,
  updateMyProfile,
  updateUser,
} from '../controllers/userController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { allowRoles } from '../middleware/roleMiddleware.js'

const router = Router()

// Authenticated user profile (HR and Employee)
router.get('/profile', authMiddleware, getMyProfile)
router.patch('/profile', authMiddleware, updateMyProfile)

// HR and Employee can view user birthdays
router.get('/birthdays', authMiddleware, getBirthdays)

// HR only: employee management
router.get('/roles', authMiddleware, allowRoles('hr'), getRoles)
router.get('/', authMiddleware, allowRoles('hr'), getUsers)
router.post('/', authMiddleware, allowRoles('hr'), createUser)
router.put('/:id', authMiddleware, allowRoles('hr'), updateUser)
router.patch('/:id/status', authMiddleware, allowRoles('hr'), toggleUserStatus)

export default router
