import { resetContainer } from '@/core/dependencyContainer'
import { resetRepositoryManager } from '@/core/repositoryManager'
import { vi } from 'vitest'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { Plan } from '../../entities/Plan'
import { BillingPlanListUseCase } from './BillingPlanListUseCase'
import { BillingPlanListJobInterface } from './BillingPlanListJobInterface'

describe('BillingPlanListUseCase', () => {
	const billingRepo = { findActivePlans: vi.fn() }

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: {
				get: (name: string) => {
					if (name === 'billing') return billingRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		}) as unknown as DependencyContainer

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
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
