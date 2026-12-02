import {
	applicationManifest,
	applicationRegistry
} from '../applicationManifest'
import { STABLE_REPOSITORY_IDS, STABLE_USE_CASE_IDS } from '@/core/registry'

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
})
