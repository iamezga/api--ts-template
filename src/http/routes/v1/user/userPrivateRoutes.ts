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
	validationMiddleware('userListUseCaseRules'),
	moduleGuard('users'),
	permissionMiddleware('UserListUseCase'),
	useCaseMiddleware('UserListUseCase')
)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware('userCreateUseCaseRules'),
	moduleGuard('users'),
	permissionMiddleware('UserCreateUseCase'),
	useCaseMiddleware('UserCreateUseCase')
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware('userGetUseCaseRules'),
	moduleGuard('users'),
	permissionMiddleware('UserGetUseCase'),
	useCaseMiddleware('UserGetUseCase')
)

router.patch(
	'/:id',
	requestPayloadMiddleware(),
	validationMiddleware('userUpdateUseCaseRules'),
	moduleGuard('users'),
	permissionMiddleware('UserUpdateUseCase'),
	useCaseMiddleware('UserUpdateUseCase')
)

router.delete(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware('userDeleteUseCaseRules'),
	moduleGuard('users'),
	permissionMiddleware('UserDeleteUseCase'),
	useCaseMiddleware('UserDeleteUseCase')
)

export { router as userPrivateRoutes }
