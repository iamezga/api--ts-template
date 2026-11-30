import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { Router } from 'express'

const router = Router()

const organizationCreate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.organization.create
)
const organizationGet = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.organization.get
)
const organizationList = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.organization.list
)
const organizationUpdate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.organization.update
)

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false }),
	validationMiddleware(organizationList),
	moduleGuard('organizations'),
	permissionMiddleware(organizationList),
	useCaseMiddleware(organizationList)
)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware(organizationCreate),
	moduleGuard('organizations'),
	permissionMiddleware(organizationCreate),
	useCaseMiddleware(organizationCreate)
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware(organizationGet),
	moduleGuard('organizations'),
	permissionMiddleware(organizationGet),
	useCaseMiddleware(organizationGet)
)

router.patch(
	'/:id',
	requestPayloadMiddleware(),
	validationMiddleware(organizationUpdate),
	moduleGuard('organizations'),
	permissionMiddleware(organizationUpdate),
	useCaseMiddleware(organizationUpdate)
)

export { router as organizationPrivateRoutes }
