import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { applicationRegistry } from '@/modules/applicationManifest'
import { Router } from 'express'

const router = Router()
const taskCreate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.task.create
)
const taskDelete = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.task.delete
)
const taskGet = applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.task.get)
const taskList = applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.task.list)
const taskUpdate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.task.update
)

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false }),
	moduleGuard('tasks'),
	permissionMiddleware(taskList),
	validationMiddleware(taskList),
	useCaseMiddleware(taskList)
)

router.post(
	'/',
	requestPayloadMiddleware(),
	moduleGuard('tasks'),
	permissionMiddleware(taskCreate),
	validationMiddleware(taskCreate),
	useCaseMiddleware(taskCreate)
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	moduleGuard('tasks'),
	permissionMiddleware(taskGet),
	validationMiddleware(taskGet),
	useCaseMiddleware(taskGet)
)

router.patch(
	'/:id',
	requestPayloadMiddleware(),
	moduleGuard('tasks'),
	permissionMiddleware(taskUpdate),
	validationMiddleware(taskUpdate),
	useCaseMiddleware(taskUpdate)
)

router.delete(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	moduleGuard('tasks'),
	permissionMiddleware(taskDelete),
	validationMiddleware(taskDelete),
	useCaseMiddleware(taskDelete)
)

export { router as taskPrivateRoutes }
