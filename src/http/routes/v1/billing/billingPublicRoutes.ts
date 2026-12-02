import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { billingWebhookMiddleware } from '@/http/middlewares/billingWebhookMiddleware'
import { Router } from 'express'

const router = Router()

const billingPlans = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.billing.plans
)
const billingWebhook = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.billing.webhook
)

router.get(
	'/plans',
	requestPayloadMiddleware({ params: false, body: false, files: false }),
	validationMiddleware(billingPlans),
	useCaseMiddleware(billingPlans)
)

router.post(
	'/webhook',
	requestPayloadMiddleware({ params: false, body: false, files: false }),
	billingWebhookMiddleware(),
	validationMiddleware(billingWebhook),
	useCaseMiddleware(billingWebhook)
)

export { router as billingPublicRoutes }
