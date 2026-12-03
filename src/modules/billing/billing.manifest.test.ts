import {
	applicationManifest,
	applicationRegistry
} from '../applicationManifest'
import { STABLE_REPOSITORY_IDS, STABLE_USE_CASE_IDS } from '@/core/registry'
import {
	createContainerMock,
	instantiateRepositoryBinding
} from '@/test-utils/mocks'
import { billingManifest } from './billing.manifest'
import { BillingRepository } from './repository/BillingRepository'

describe('billing manifest', () => {
	it('registers billing use cases and repository', () => {
		expect(applicationManifest.modules.map(module => module.key)).toContain(
			'billing'
		)
		expect(
			applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.billing.plans).id
		).toBe('billing.plans')
		expect(
			applicationRegistry.getUseCase(STABLE_USE_CASE_IDS.billing.webhook).id
		).toBe('billing.webhook')
		expect(
			applicationRegistry.getRepository(STABLE_REPOSITORY_IDS.billing)
		).toBeDefined()
	})

	it('instantiates the bound repository', () => {
		const container = createContainerMock()

		for (const binding of billingManifest.repositories) {
			expect(instantiateRepositoryBinding(binding, container)).toBeInstanceOf(
				BillingRepository
			)
		}
	})
})
