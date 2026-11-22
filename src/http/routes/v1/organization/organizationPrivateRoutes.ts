import { authMiddleware } from '@/http/middlewares/authMiddleware'
import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { Router } from 'express'

const router = Router()

// All organization routes require authentication
router.use(authMiddleware)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware('organizationCreateUseCaseRules'),
	permissionMiddleware('OrganizationCreateUseCase'),
	useCaseMiddleware('OrganizationCreateUseCase')
)

export { router as organizationPrivateRoutes }
