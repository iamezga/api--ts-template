import { moduleGuard } from '@/http/middlewares/moduleGuard'
import { permissionMiddleware } from '@/http/middlewares/permissionMiddleware'
import { requestPayloadMiddleware } from '@/http/middlewares/requestPayloadMiddleware'
import { useCaseMiddleware } from '@/http/middlewares/useCaseMiddleware'
import { validationMiddleware } from '@/http/middlewares/validationMiddleware'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { applicationRegistry } from '@/modules/applicationManifest'
import { Router } from 'express'

const router = Router()

const billingCheckout = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.billing.checkout
)
const billingPortal = applicationRegistry.getUseCase(
	STABLE_USE_CASE_IDS.billing.portal
)

router.post(
	'/checkout',
	requestPayloadMiddleware(),
	moduleGuard('billing'),
	permissionMiddleware(billingCheckout),
	validationMiddleware(billingCheckout),
	useCaseMiddleware(billingCheckout)
)

router.get(
	'/portal',
	requestPayloadMiddleware({ params: false, body: false, files: false }),
	moduleGuard('billing'),
	permissionMiddleware(billingPortal),
	validationMiddleware(billingPortal),
	useCaseMiddleware(billingPortal)
)

export { router as billingPrivateRoutes }
