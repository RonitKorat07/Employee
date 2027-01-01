import { Router } from 'express'
import {
  getBirthdays,
  getMyProfile,
  getUsers,
  updateMyProfile,
} from '../controllers/userController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { allowRoles } from '../middleware/roleMiddleware.js'

const router = Router()

// Authenticated user profile (HR and Employee)
router.get('/profile', authMiddleware, getMyProfile)
router.patch('/profile', authMiddleware, updateMyProfile)

// HR and Employee can view user birthdays
router.get('/birthdays', authMiddleware, getBirthdays)

// HR only: list all users
router.get('/', authMiddleware, allowRoles('hr'), getUsers)

export default router
