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
	validationMiddleware('membershipListUseCaseRules'),
	moduleGuard('memberships'),
	permissionMiddleware('MembershipListUseCase'),
	useCaseMiddleware('MembershipListUseCase')
)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware('membershipCreateUseCaseRules'),
	moduleGuard('memberships'),
	permissionMiddleware('MembershipCreateUseCase'),
	useCaseMiddleware('MembershipCreateUseCase')
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware('membershipGetUseCaseRules'),
	moduleGuard('memberships'),
	permissionMiddleware('MembershipGetUseCase'),
	useCaseMiddleware('MembershipGetUseCase')
)

router.get(
	'/select/:id',
	requestPayloadMiddleware(),
	validationMiddleware('membershipSelectUseCaseRules'),
	moduleGuard('memberships'),
	permissionMiddleware('MembershipSelectUseCase'),
	useCaseMiddleware('MembershipSelectUseCase')
)

router.post(
	'/:id/module',
	requestPayloadMiddleware({ query: false, files: false }),
	(req, res, next) => {
		const job = res.locals.job
		job.setData({ ...job.getData(), id: req.params.id })
		next()
	},
	moduleGuard('memberships'),
	permissionMiddleware('MembershipModuleActivateUseCase'),
	validationMiddleware('membershipModuleActivateUseCaseRules'),
	useCaseMiddleware('MembershipModuleActivateUseCase')
)

router.delete(
	'/:id/module/:moduleId',
	requestPayloadMiddleware({ body: false, query: false, files: false }),
	(req, res, next) => {
		const job = res.locals.job
		job.setData({ id: req.params.id, moduleId: req.params.moduleId })
		next()
	},
	moduleGuard('memberships'),
	permissionMiddleware('MembershipModuleDeactivateUseCase'),
	validationMiddleware('membershipModuleDeactivateUseCaseRules'),
	useCaseMiddleware('MembershipModuleDeactivateUseCase')
)

export { router as membershipPrivateRoutes }
