import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { Router } from 'express'

const router = Router()

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false, files: false }),
	permissionMiddleware('PermissionListUseCase'),
	validationMiddleware('permissionListUseCaseRules'),
	useCaseMiddleware('PermissionListUseCase')
)

router.post(
	'/',
	requestPayloadMiddleware({ params: false, query: false, files: false }),
	permissionMiddleware('PermissionCreateUseCase'),
	validationMiddleware('permissionCreateUseCaseRules'),
	useCaseMiddleware('PermissionCreateUseCase')
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false, files: false }),
	permissionMiddleware('PermissionGetUseCase'),
	validationMiddleware('permissionGetUseCaseRules'),
	useCaseMiddleware('PermissionGetUseCase')
)

router.patch(
	'/:id',
	requestPayloadMiddleware({ query: false, files: false }),
	(req, res, next) => {
		const job = res.locals.job
		job.setData({ ...job.getData(), id: req.params.id })
		next()
	},
	permissionMiddleware('PermissionUpdateUseCase'),
	validationMiddleware('permissionUpdateUseCaseRules'),
	useCaseMiddleware('PermissionUpdateUseCase')
)

router.delete(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false, files: false }),
	permissionMiddleware('PermissionDeleteUseCase'),
	validationMiddleware('permissionDeleteUseCaseRules'),
	useCaseMiddleware('PermissionDeleteUseCase')
)

export { router as permissionPrivateRoutes }
