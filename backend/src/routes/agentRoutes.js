import { Router } from 'express'
import {
  createAgent,
  deleteAgent,
  getAgent,
  listAgents,
  updateAgent,
} from '../controllers/agentController.js'
import authMiddleware from '../middleware/auth.middleware.js'

const router = Router()

router.use(authMiddleware)
router.post('/', createAgent)
router.get('/', listAgents)
router.get('/:id', getAgent)
router.put('/:id', updateAgent)
router.patch('/:id', updateAgent)
router.delete('/:id', deleteAgent)

export default router
