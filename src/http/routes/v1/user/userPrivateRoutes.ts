import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { Router } from 'express'

const router = Router()

const userCreate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.user.create
)
const userDelete = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.user.delete
)
const userGet = applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.user.get)
const userList = applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.user.list)
const userInvite = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.user.invite
)
const userInviteResend = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.user.inviteResend
)
const userInviteRevoke = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.user.inviteRevoke
)
const userUpdate = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.user.update
)

router.get(
	'/',
	requestPayloadMiddleware({ params: false, body: false }),
	validationMiddleware(userList),
	moduleGuard('users'),
	permissionMiddleware(userList),
	useCaseMiddleware(userList)
)

router.post(
	'/',
	requestPayloadMiddleware(),
	validationMiddleware(userCreate),
	moduleGuard('users'),
	permissionMiddleware(userCreate),
	useCaseMiddleware(userCreate)
)

router.post(
	'/invite',
	requestPayloadMiddleware(),
	validationMiddleware(userInvite),
	moduleGuard('users'),
	permissionMiddleware(userInvite),
	useCaseMiddleware(userInvite)
)

router.post(
	'/:id/invite/resend',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware(userInviteResend),
	moduleGuard('users'),
	permissionMiddleware(userInviteResend),
	useCaseMiddleware(userInviteResend)
)

router.post(
	'/:id/invite/revoke',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware(userInviteRevoke),
	moduleGuard('users'),
	permissionMiddleware(userInviteRevoke),
	useCaseMiddleware(userInviteRevoke)
)

router.get(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware(userGet),
	moduleGuard('users'),
	permissionMiddleware(userGet),
	useCaseMiddleware(userGet)
)

router.patch(
	'/:id',
	requestPayloadMiddleware(),
	validationMiddleware(userUpdate),
	moduleGuard('users'),
	permissionMiddleware(userUpdate),
	useCaseMiddleware(userUpdate)
)

router.delete(
	'/:id',
	requestPayloadMiddleware({ body: false, query: false }),
	validationMiddleware(userDelete),
	moduleGuard('users'),
	permissionMiddleware(userDelete),
	useCaseMiddleware(userDelete)
)

export { router as userPrivateRoutes }
