import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { Router } from 'express'

const router = Router()

const authLogout = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.auth.logout
)
const authMe = applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.auth.me)
const authPasswordChange = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.auth.passwordChange
)

router.get('/me', validationMiddleware(authMe), useCaseMiddleware(authMe))

router.post(
	'/logout',
	validationMiddleware(authLogout),
	useCaseMiddleware(authLogout)
)

router.post(
	'/password/change',
	requestPayloadMiddleware(),
	validationMiddleware(authPasswordChange),
	useCaseMiddleware(authPasswordChange)
)

export { router as authPrivateRoutes }
