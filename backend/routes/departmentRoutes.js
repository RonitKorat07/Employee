import { Router } from 'express'
import {
  createDepartment,
  deleteDepartment,
  getDepartments,
  updateDepartment,
} from '../controllers/departmentController.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { allowRoles } from '../middleware/roleMiddleware.js'

const router = Router()

// Authenticated users can view departments
router.get('/', authMiddleware, getDepartments)

// HR only: manage departments
router.post('/', authMiddleware, allowRoles('hr'), createDepartment)
router.put('/:id', authMiddleware, allowRoles('hr'), updateDepartment)
router.delete('/:id', authMiddleware, allowRoles('hr'), deleteDepartment)

export default router
