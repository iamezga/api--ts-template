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
	validationMiddleware('organizationListUseCaseRules'),
	moduleGuard('organizations'),
	permissionMiddleware('OrganizationListUseCase'),
	useCaseMiddleware('OrganizationListUseCase')
)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware('organizationCreateUseCaseRules'),
	moduleGuard('organizations'),
	permissionMiddleware('OrganizationCreateUseCase'),
	useCaseMiddleware('OrganizationCreateUseCase')
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware('organizationGetUseCaseRules'),
	moduleGuard('organizations'),
	permissionMiddleware('OrganizationGetUseCase'),
	useCaseMiddleware('OrganizationGetUseCase')
)

router.patch(
	'/:id',
	requestPayloadMiddleware(),
	validationMiddleware('organizationUpdateUseCaseRules'),
	moduleGuard('organizations'),
	permissionMiddleware('OrganizationUpdateUseCase'),
	useCaseMiddleware('OrganizationUpdateUseCase')
)

export { router as organizationPrivateRoutes }
