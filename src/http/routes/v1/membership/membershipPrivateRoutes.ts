import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { Router } from 'express'

const router = Router()

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware('membershipCreateUseCaseRules'),
	permissionMiddleware('MembershipCreateUseCase'),
	useCaseMiddleware('MembershipCreateUseCase')
)

router.get(
	'/select/:id',
	requestPayloadMiddleware(),
	validationMiddleware('membershipSelectUseCaseRules'),
	permissionMiddleware('MembershipSelectUseCase'),
	useCaseMiddleware('MembershipSelectUseCase')
)

export { router as membershipPrivateRoutes }
