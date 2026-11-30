import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { Router } from 'express'

const router = Router()

const membershipCreate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.membership.create
)
const membershipGet = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.membership.get
)
const membershipList = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.membership.list
)
const membershipModuleActivate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.membership.activateModule
)
const membershipModuleDeactivate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.membership.deactivateModule
)
const membershipSelect = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.membership.select
)

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false }),
	validationMiddleware(membershipList),
	moduleGuard('memberships'),
	permissionMiddleware(membershipList),
	useCaseMiddleware(membershipList)
)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware(membershipCreate),
	moduleGuard('memberships'),
	permissionMiddleware(membershipCreate),
	useCaseMiddleware(membershipCreate)
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware(membershipGet),
	moduleGuard('memberships'),
	permissionMiddleware(membershipGet),
	useCaseMiddleware(membershipGet)
)

router.get(
	'/select/:id',
	requestPayloadMiddleware(),
	validationMiddleware(membershipSelect),
	moduleGuard('memberships'),
	permissionMiddleware(membershipSelect),
	useCaseMiddleware(membershipSelect)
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
	permissionMiddleware(membershipModuleActivate),
	validationMiddleware(membershipModuleActivate),
	useCaseMiddleware(membershipModuleActivate)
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
	permissionMiddleware(membershipModuleDeactivate),
	validationMiddleware(membershipModuleDeactivate),
	useCaseMiddleware(membershipModuleDeactivate)
)

export { router as membershipPrivateRoutes }
