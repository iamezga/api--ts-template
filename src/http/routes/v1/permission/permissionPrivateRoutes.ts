import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { Router } from 'express'

const router = Router()

const permissionCreate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.permission.create
)
const permissionDelete = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.permission.delete
)
const permissionGet = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.permission.get
)
const permissionList = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.permission.list
)
const permissionUpdate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.permission.update
)

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false, files: false }),
	moduleGuard('permissions'),
	permissionMiddleware(permissionList),
	validationMiddleware(permissionList),
	useCaseMiddleware(permissionList)
)

router.post(
	'/',
	requestPayloadMiddleware({ params: false, query: false, files: false }),
	moduleGuard('permissions'),
	permissionMiddleware(permissionCreate),
	validationMiddleware(permissionCreate),
	useCaseMiddleware(permissionCreate)
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false, files: false }),
	moduleGuard('permissions'),
	permissionMiddleware(permissionGet),
	validationMiddleware(permissionGet),
	useCaseMiddleware(permissionGet)
)

router.patch(
	'/:id',
	requestPayloadMiddleware({ query: false, files: false }),
	(req, res, next) => {
		const job = res.locals.job
		job.setData({ ...job.getData(), id: req.params.id })
		next()
	},
	moduleGuard('permissions'),
	permissionMiddleware(permissionUpdate),
	validationMiddleware(permissionUpdate),
	useCaseMiddleware(permissionUpdate)
)

router.delete(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false, files: false }),
	moduleGuard('permissions'),
	permissionMiddleware(permissionDelete),
	validationMiddleware(permissionDelete),
	useCaseMiddleware(permissionDelete)
)

export { router as permissionPrivateRoutes }
