import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { Router } from 'express'

const router = Router()

const roleCreate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.role.create
)
const roleGet = applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.role.get)
const roleList = applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.role.list)
const roleUpdate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.role.update
)

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false }),
	validationMiddleware(roleList),
	moduleGuard('roles'),
	permissionMiddleware(roleList),
	useCaseMiddleware(roleList)
)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware(roleCreate),
	moduleGuard('roles'),
	permissionMiddleware(roleCreate),
	useCaseMiddleware(roleCreate)
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware(roleGet),
	moduleGuard('roles'),
	permissionMiddleware(roleGet),
	useCaseMiddleware(roleGet)
)

router.patch(
	'/:id',
	requestPayloadMiddleware(),
	validationMiddleware(roleUpdate),
	moduleGuard('roles'),
	permissionMiddleware(roleUpdate),
	useCaseMiddleware(roleUpdate)
)

export { router as rolePrivateRoutes }
