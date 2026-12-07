import { rateLimiterMiddleware } from '@/http/middlewares/rateLimiterMiddleware'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { Router } from 'express'

const router = Router()

const authLogin = applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.auth.login)
const authPasswordRecoveryRequest = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.auth.passwordRecoveryRequest
)
const authPasswordRecoveryVerify = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.auth.passwordRecoveryVerify
)
const authPasswordReset = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.auth.passwordReset
)
const authSignup = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.auth.signup
)
const authAcceptInvite = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.auth.acceptInvite
)
const authVerifyEmail = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.auth.verifyEmail
)

router.post(
	'/login',
	requestPayloadMiddleware(),
	rateLimiterMiddleware(5, 60, 300), // max 5 requests per 60 seconds with a block of 5mins if exceeded
	validationMiddleware(authLogin),
	useCaseMiddleware(authLogin)
)
router.post(
	'/signup',
	requestPayloadMiddleware(),
	rateLimiterMiddleware(3, 60, 300), // max 3 requests per 60 seconds with a block of 5mins if exceeded
	validationMiddleware(authSignup),
	useCaseMiddleware(authSignup)
)
router.post(
	'/accept-invite',
	requestPayloadMiddleware(),
	rateLimiterMiddleware(3, 60, 300),
	validationMiddleware(authAcceptInvite),
	useCaseMiddleware(authAcceptInvite)
)
router.post(
	'/verify-email',
	requestPayloadMiddleware(),
	rateLimiterMiddleware(10, 60, 300), // max 10 requests per 60 seconds with a block of 5mins if exceeded
	validationMiddleware(authVerifyEmail),
	useCaseMiddleware(authVerifyEmail)
)
router.post(
	'/password-recovery/request',
	requestPayloadMiddleware(),
	rateLimiterMiddleware(3, 60, 300), // max 3 requests per 60 seconds with a block of 5mins if exceeded
	validationMiddleware(authPasswordRecoveryRequest),
	useCaseMiddleware(authPasswordRecoveryRequest)
)
router.post(
	'/password-recovery/verify',
	requestPayloadMiddleware(),
	rateLimiterMiddleware(10, 60, 300), // max 10 requests per 60 seconds with a block of 5mins if exceeded
	validationMiddleware(authPasswordRecoveryVerify),
	useCaseMiddleware(authPasswordRecoveryVerify)
)
router.post(
	'/password-recovery/reset',
	requestPayloadMiddleware(),
	rateLimiterMiddleware(3, 60, 300), // max 3 requests per 60 seconds with a block of 5mins if exceeded
	validationMiddleware(authPasswordReset),
	useCaseMiddleware(authPasswordReset)
)

export { router as authPublicRoutes }
