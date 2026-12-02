import { resetContainer } from '@/core/dependencyContainer'
import { resetRepositoryManager } from '@/core/repositoryManager'
import { BadRequestError } from '@/errors'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { Logger } from 'pino'
import Stripe from 'stripe'
import { vi } from 'vitest'
import { Plan } from '../../entities/Plan'
import { BillingCheckoutJobInterface } from './BillingCheckoutJobInterface'
import { BillingCheckoutUseCase } from './BillingCheckoutUseCase'

const checkoutCreate = vi.fn()

vi.mock('stripe', () => ({
	default: vi.fn(function () {
		return {
			checkout: { sessions: { create: checkoutCreate } }
		}
	})
}))

describe('BillingCheckoutUseCase', () => {
	const billingRepo = { findPlanByKey: vi.fn() }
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
					if (name === 'billing') return billingRepo
					if (name === 'organization') return organizationRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			},
			config: { get: (key: string) => configValues[key] },
			logger
		}) as unknown as DependencyContainer

	const makeJob = (
		data: Record<string, unknown> = { planKey: 'pro' },
		opts: {
			membership?: unknown
			hasMembership?: boolean
			roleScope?: 'TENANT' | 'SYSTEM'
		} = {}
	): BillingCheckoutJobInterface => {
		const hasMembership = opts.hasMembership ?? true
		return {
			getData: () => data,
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-1',
				email: 'user@example.com',
				membership: hasMembership
					? (opts.membership ?? {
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
								scope: opts.roleScope ?? 'TENANT'
							},
							permissions: {},
							modules: []
						})
					: undefined
			}),
			logger
		} as unknown as BillingCheckoutJobInterface
	}

	const paidPlan: Plan = {
		id: 'plan-pro',
		key: 'pro',
		name: 'Pro',
		stripePriceId: 'price_pro',
		modules: ['billing'],
		limits: {},
		rank: 1,
		active: true,
		createdAt: new Date('2026-12-01'),
		updatedAt: new Date('2026-12-01'),
		deletedAt: null
	}

	const organization = {
		id: 'org-1',
		name: 'Org',
		slug: 'org',
		email: null,
		phone: null,
		address: null,
		timezone: 'UTC',
		scope: 'TENANT' as const,
		config: {},
		planType: 'free',
		createdAt: new Date('2026-12-01'),
		updatedAt: new Date('2026-12-01'),
		deletedAt: null
	}

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
		vi.clearAllMocks()
		configValues['stripe.secretKey'] = 'sk_test_123'
		billingRepo.findPlanByKey.mockResolvedValue(paidPlan)
		organizationRepo.findById.mockResolvedValue(organization)
		checkoutCreate.mockResolvedValue({
			url: 'https://checkout.stripe.com/session'
		})
	})

	afterEach(() => {
		resetContainer()
		resetRepositoryManager()
	})

	it('declares the billing.checkout permission', () => {
		expect(BillingCheckoutUseCase.permission).toBe('billing.checkout')
	})

	it('throws BadRequestError when the user has no membership', async () => {
		await expect(
			new BillingCheckoutUseCase(makeContainer()).run(
				makeJob({}, { hasMembership: false })
			)
		).rejects.toBeInstanceOf(BadRequestError)
		expect(billingRepo.findPlanByKey).not.toHaveBeenCalled()
	})

	it('allows SYSTEM-scoped roles to check out for their organization', async () => {
		const result = await new BillingCheckoutUseCase(makeContainer()).run(
			makeJob({}, { roleScope: 'SYSTEM' })
		)

		expect(result.data.url).toBe('https://checkout.stripe.com/session')
	})

	it('throws BadRequestError when the plan is not available for checkout', async () => {
		billingRepo.findPlanByKey.mockResolvedValue(null)

		await expect(
			new BillingCheckoutUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('throws BadRequestError when the plan has no Stripe price', async () => {
		billingRepo.findPlanByKey.mockResolvedValue({
			...paidPlan,
			stripePriceId: null
		})

		await expect(
			new BillingCheckoutUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('throws BadRequestError when Stripe is not configured', async () => {
		configValues['stripe.secretKey'] = ''

		await expect(
			new BillingCheckoutUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('throws BadRequestError when the organization is not found', async () => {
		organizationRepo.findById.mockResolvedValue(null)

		await expect(
			new BillingCheckoutUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('creates a checkout session and returns its URL', async () => {
		const result = await new BillingCheckoutUseCase(makeContainer()).run(
			makeJob()
		)

		expect(Stripe).toHaveBeenCalledWith('sk_test_123')
		expect(checkoutCreate).toHaveBeenCalledWith({
			mode: 'subscription',
			client_reference_id: 'org-1',
			customer: undefined,
			customer_email: 'user@example.com',
			line_items: [{ price: 'price_pro', quantity: 1 }],
			success_url:
				'https://app.example.com/billing/success?session_id={CHECKOUT_SESSION_ID}',
			cancel_url: 'https://app.example.com/billing/cancel',
			subscription_data: { metadata: { organizationId: 'org-1' } }
		})
		expect(result.data).toEqual({
			url: 'https://checkout.stripe.com/session'
		})
		expect(result.metadata?.attempts).toBe(1)
	})

	it('reuses the existing Stripe customer when configured', async () => {
		organizationRepo.findById.mockResolvedValue({
			...organization,
			config: { stripeCustomerId: 'cus_123' }
		})

		await new BillingCheckoutUseCase(makeContainer()).run(makeJob())

		expect(checkoutCreate).toHaveBeenCalledWith(
			expect.objectContaining({
				customer: 'cus_123',
				customer_email: undefined
			})
		)
	})

	it('throws BadRequestError when Stripe returns no checkout URL', async () => {
		checkoutCreate.mockResolvedValue({ url: null })

		await expect(
			new BillingCheckoutUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'billing.checkout': true } }
			})
		} as unknown as BillingCheckoutJobInterface

		const result = await BillingCheckoutUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'billing.checkout' })
	})
})
