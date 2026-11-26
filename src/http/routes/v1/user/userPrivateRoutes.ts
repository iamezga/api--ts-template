import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { Router } from 'express'

const router = Router()

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false }),
	validationMiddleware('userListUseCaseRules'),
	permissionMiddleware('UserListUseCase'),
	useCaseMiddleware('UserListUseCase')
)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware('userCreateUseCaseRules'),
	permissionMiddleware('UserCreateUseCase'),
	useCaseMiddleware('UserCreateUseCase')
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware('userGetUseCaseRules'),
	permissionMiddleware('UserGetUseCase'),
	useCaseMiddleware('UserGetUseCase')
)

router.patch(
	'/:id',
	requestPayloadMiddleware(),
	validationMiddleware('userUpdateUseCaseRules'),
	permissionMiddleware('UserUpdateUseCase'),
	useCaseMiddleware('UserUpdateUseCase')
)

router.delete(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware('userDeleteUseCaseRules'),
	permissionMiddleware('UserDeleteUseCase'),
	useCaseMiddleware('UserDeleteUseCase')
)

export { router as userPrivateRoutes }
