import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { Router } from 'express'

const router = Router()

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false }),
	validationMiddleware('roleListUseCaseRules'),
	moduleGuard('roles'),
	permissionMiddleware('RoleListUseCase'),
	useCaseMiddleware('RoleListUseCase')
)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware('roleCreateUseCaseRules'),
	moduleGuard('roles'),
	permissionMiddleware('RoleCreateUseCase'),
	useCaseMiddleware('RoleCreateUseCase')
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware('roleGetUseCaseRules'),
	moduleGuard('roles'),
	permissionMiddleware('RoleGetUseCase'),
	useCaseMiddleware('RoleGetUseCase')
)

router.patch(
	'/:id',
	requestPayloadMiddleware(),
	validationMiddleware('roleUpdateUseCaseRules'),
	moduleGuard('roles'),
	permissionMiddleware('RoleUpdateUseCase'),
	useCaseMiddleware('RoleUpdateUseCase')
)

export { router as rolePrivateRoutes }
