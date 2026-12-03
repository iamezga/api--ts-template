import { vi } from 'vitest'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { Plan } from '../../entities/Plan'
import { BillingPlanListUseCase } from './BillingPlanListUseCase'
import { BillingPlanListJobInterface } from './BillingPlanListJobInterface'
import { createRepositoryManagerMock } from '@/test-utils/mocks'
import { resetTestSingletons } from '@/test-utils/resetSingletons'

describe('BillingPlanListUseCase', () => {
	const billingRepo = { findActivePlans: vi.fn() }

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: createRepositoryManagerMock({ billing: billingRepo })
		}) as unknown as DependencyContainer

	beforeEach(() => {
		resetTestSingletons()
		vi.clearAllMocks()
	})

	it('returns active plans', async () => {
		const plan: Plan = {
			id: 'plan-free',
			key: 'free',
			name: 'Free',
			stripePriceId: null,
			modules: ['core', 'billing'],
			limits: {},
			rank: 0,
			active: true,
			createdAt: new Date('2026-12-01'),
			updatedAt: new Date('2026-12-01'),
			deletedAt: null
		}
		billingRepo.findActivePlans.mockResolvedValue([plan])

		const result = await new BillingPlanListUseCase(makeContainer()).run({
			getAttempts: () => 1
		} as unknown as BillingPlanListJobInterface)

		expect(result.data).toEqual([plan])
		expect(result.metadata?.attempts).toBe(1)
	})

	it('returns an empty list when no active plans exist', async () => {
		billingRepo.findActivePlans.mockResolvedValue([])

		const result = await new BillingPlanListUseCase(makeContainer()).run({
			getAttempts: () => 1
		} as unknown as BillingPlanListJobInterface)

		expect(result.data).toEqual([])
	})
})
