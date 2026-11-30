import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { Router } from 'express'

const router = Router()

router.get(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware('auditListUseCaseRules'),
	moduleGuard('audit'),
	permissionMiddleware('AuditListUseCase'),
	useCaseMiddleware('AuditListUseCase')
)

router.get(
	'/:id',
	requestPayloadMiddleware(),
	validationMiddleware('auditGetUseCaseRules'),
	moduleGuard('audit'),
	permissionMiddleware('AuditGetUseCase'),
	useCaseMiddleware('AuditGetUseCase')
)

export { router as auditPrivateRoutes }
