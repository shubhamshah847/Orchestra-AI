import { Router } from 'express'
import {
  deleteUser,
  loginUser,
  logoutUser,
  registerUser,
  updateUser,
} from '../controllers/userController.js'
import authMiddleware from '../middleware/auth.middleware.js'

const router = Router()

router.post('/register/user', registerUser)
router.post('/login', loginUser)
router.post('/logout', logoutUser)
router.put('/:id', authMiddleware, updateUser)
router.patch('/:id', authMiddleware,  updateUser)
router.delete('/:id', authMiddleware,  deleteUser)

export default router
