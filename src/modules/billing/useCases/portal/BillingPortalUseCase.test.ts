import { resetContainer } from '@/core/dependencyContainer'
import { resetRepositoryManager } from '@/core/repositoryManager'
import { BadRequestError } from '@/errors'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { Logger } from 'pino'
import Stripe from 'stripe'
import { vi } from 'vitest'
import { BillingPortalJobInterface } from './BillingPortalJobInterface'
import { BillingPortalUseCase } from './BillingPortalUseCase'

const portalCreate = vi.fn()

vi.mock('stripe', () => ({
	default: vi.fn(function () {
		return {
			billingPortal: { sessions: { create: portalCreate } }
		}
	})
}))

describe('BillingPortalUseCase', () => {
	const organizationRepo = { findById: vi.fn() }
	const logger = {
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn(),
		debug: vi.fn(),
		child: vi.fn().mockReturnThis()
	} as unknown as Logger

	const configValues: Record<string, string> = {
		'stripe.secretKey': 'sk_test_123',
		'front.url': 'https://app.example.com'
	}

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: {
				get: (name: string) => {
					if (name === 'organization') return organizationRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			},
			config: { get: (key: string) => configValues[key] },
			logger
		}) as unknown as DependencyContainer

	const makeJob = (hasMembership = true): BillingPortalJobInterface =>
		({
			getData: () => ({}),
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-1',
				email: 'user@example.com',
				membership: hasMembership
					? {
							id: 'm1',
							organization: {
								id: 'org-1',
								name: 'Org',
								timezone: 'UTC',
								scope: 'TENANT'
							},
							role: {
								id: 'r1',
								name: 'admin',
								label: 'Admin',
								scope: 'TENANT'
							},
							permissions: {},
							modules: []
						}
					: undefined
			}),
			logger
		}) as unknown as BillingPortalJobInterface

	const organization = {
		id: 'org-1',
		name: 'Org',
		slug: 'org',
		email: null,
		phone: null,
		address: null,
		timezone: 'UTC',
		scope: 'TENANT' as const,
		config: { stripeCustomerId: 'cus_123' },
		planType: 'pro',
		createdAt: new Date('2026-12-01'),
		updatedAt: new Date('2026-12-01'),
		deletedAt: null
	}

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
		vi.clearAllMocks()
		configValues['stripe.secretKey'] = 'sk_test_123'
		organizationRepo.findById.mockResolvedValue(organization)
		portalCreate.mockResolvedValue({ url: 'https://billing.stripe.com/portal' })
	})

	afterEach(() => {
		resetContainer()
		resetRepositoryManager()
	})

	it('declares the billing.portal permission', () => {
		expect(BillingPortalUseCase.permission).toBe('billing.portal')
	})

	it('throws BadRequestError when the user has no membership', async () => {
		await expect(
			new BillingPortalUseCase(makeContainer()).run(makeJob(false))
		).rejects.toBeInstanceOf(BadRequestError)
		expect(organizationRepo.findById).not.toHaveBeenCalled()
	})

	it('throws BadRequestError when the organization has no Stripe customer', async () => {
		organizationRepo.findById.mockResolvedValue({
			...organization,
			config: {}
		})

		await expect(
			new BillingPortalUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('throws BadRequestError when the organization is not found', async () => {
		organizationRepo.findById.mockResolvedValue(null)

		await expect(
			new BillingPortalUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('throws BadRequestError when Stripe is not configured', async () => {
		configValues['stripe.secretKey'] = ''

		await expect(
			new BillingPortalUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('creates a portal session and returns its URL', async () => {
		const result = await new BillingPortalUseCase(makeContainer()).run(
			makeJob()
		)

		expect(Stripe).toHaveBeenCalledWith('sk_test_123')
		expect(portalCreate).toHaveBeenCalledWith({
			customer: 'cus_123',
			return_url: 'https://app.example.com/billing'
		})
		expect(result.data).toEqual({ url: 'https://billing.stripe.com/portal' })
		expect(result.metadata?.attempts).toBe(1)
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'billing.portal': true } }
			})
		} as unknown as BillingPortalJobInterface

		const result = await BillingPortalUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'billing.portal' })
	})
})
