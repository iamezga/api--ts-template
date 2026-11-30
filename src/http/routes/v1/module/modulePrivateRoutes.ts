import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { Router } from 'express'

const router = Router()

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false, files: false }),
	moduleGuard('core'),
	permissionMiddleware('ModuleListUseCase'),
	validationMiddleware('moduleListUseCaseRules'),
	useCaseMiddleware('ModuleListUseCase')
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false, files: false }),
	moduleGuard('core'),
	permissionMiddleware('ModuleGetUseCase'),
	validationMiddleware('moduleGetUseCaseRules'),
	useCaseMiddleware('ModuleGetUseCase')
)

export { router as modulePrivateRoutes }
