import {
	defineModule,
	defineRepositoryBinding,
	defineUseCaseDescriptor,
	STABLE_REPOSITORY_IDS,
	STABLE_USE_CASE_IDS
} from '@/core/registry'
import { BillingRepository } from './repository/BillingRepository'
import { BillingCheckoutUseCase } from './useCases/checkout/BillingCheckoutUseCase'
import { billingCheckoutUseCaseRules } from './useCases/checkout/billingCheckoutUseCaseRules'
import { BillingPlanListUseCase } from './useCases/plans/BillingPlanListUseCase'
import { billingPlanListUseCaseRules } from './useCases/plans/billingPlanListUseCaseRules'
import { BillingPortalUseCase } from './useCases/portal/BillingPortalUseCase'
import { billingPortalUseCaseRules } from './useCases/portal/billingPortalUseCaseRules'
import { BillingWebhookUseCase } from './useCases/webhook/BillingWebhookUseCase'
import { billingWebhookUseCaseRules } from './useCases/webhook/billingWebhookUseCaseRules'

export const billingManifest = defineModule({
	key: 'billing',
	kind: 'domain',
	consumes: [
		STABLE_REPOSITORY_IDS.membership,
		STABLE_REPOSITORY_IDS.module,
		STABLE_REPOSITORY_IDS.organization
	],
	useCases: [
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.billing.checkout,
			handler: BillingCheckoutUseCase,
			rules: billingCheckoutUseCaseRules,
			permission: 'billing.checkout'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.billing.portal,
			handler: BillingPortalUseCase,
			rules: billingPortalUseCaseRules,
			permission: 'billing.portal'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.billing.plans,
			handler: BillingPlanListUseCase,
			rules: billingPlanListUseCaseRules
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.billing.webhook,
			handler: BillingWebhookUseCase,
			rules: billingWebhookUseCaseRules
		})
	],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.billing,
			provider: 'postgres',
			create: (client, container) => new BillingRepository(client, container)
		})
	]
})
