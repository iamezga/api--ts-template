import { BadRequestError, UnauthorizedError } from '@/errors'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import Stripe from 'stripe'
import { vi } from 'vitest'
import { Plan } from '../../entities/Plan'
import { BillingWebhookJobInterface } from './BillingWebhookJobInterface'
import { BillingWebhookUseCase } from './BillingWebhookUseCase'
import {
	createLoggerMock,
	createRepositoryManagerMock
} from '@/test-utils/mocks'
import { resetTestSingletons } from '@/test-utils/resetSingletons'

const constructEvent = vi.fn()

vi.mock('stripe', () => ({
	default: vi.fn(function () {
		return {
			webhooks: { constructEvent }
		}
	})
}))

describe('BillingWebhookUseCase', () => {
	const billingRepo = {
		hasProcessedEvent: vi.fn(),
		findPlanByStripePriceId: vi.fn(),
		findPlanByKey: vi.fn(),
		recordProcessedEvent: vi.fn()
	}
	const organizationRepo = { findById: vi.fn(), update: vi.fn() }
	const moduleRepo = { findByKey: vi.fn() }
	const membershipRepo = {
		findAll: vi.fn(),
		activateModule: vi.fn(),
		deactivateModule: vi.fn()
	}
	const logger = createLoggerMock()

	const configValues: Record<string, string> = {
		'stripe.secretKey': 'sk_test_123',
		'stripe.webhookSecret': 'whsec_123'
	}

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: createRepositoryManagerMock({
				billing: billingRepo,
				organization: organizationRepo,
				module: moduleRepo,
				membership: membershipRepo
			}),
			config: { get: (key: string) => configValues[key] },
			logger
		}) as unknown as DependencyContainer

	const makeJob = (): BillingWebhookJobInterface =>
		({
			getData: () => ({ rawBody: 'raw-body', signature: 'stripe-sig' }),
			getAttempts: () => 1,
			logger
		}) as unknown as BillingWebhookJobInterface

	const proPlan: Plan = {
		id: 'plan-pro',
		key: 'pro',
		name: 'Pro',
		stripePriceId: 'price_pro',
		modules: ['billing', 'core'],
		limits: {},
		rank: 1,
		active: true,
		createdAt: new Date('2026-12-01'),
		updatedAt: new Date('2026-12-01'),
		deletedAt: null
	}

	const freePlan: Plan = {
		...proPlan,
		id: 'plan-free',
		key: 'free',
		stripePriceId: null,
		modules: ['core'],
		rank: 0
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
		config: { existing: true },
		planType: 'free',
		createdAt: new Date('2026-12-01'),
		updatedAt: new Date('2026-12-01'),
		deletedAt: null
	}

	const subscriptionEvent = (
		type: string,
		subscription: Record<string, unknown>
	): Stripe.Event =>
		({
			id: 'evt_1',
			type,
			data: { object: subscription }
		}) as unknown as Stripe.Event

	const subscription = {
		metadata: { organizationId: 'org-1' },
		items: { data: [{ price: { id: 'price_pro' } }] },
		customer: 'cus_123'
	}

	const moduleByKey: Record<string, { id: string; key: string }> = {
		billing: { id: 'mod-billing', key: 'billing' },
		core: { id: 'mod-core', key: 'core' },
		users: { id: 'mod-users', key: 'users' }
	}

	const membershipWithModules = {
		id: 'm1',
		modules: [
			{
				enabled: true,
				deletedAt: null,
				module: { key: 'billing', active: true, deletedAt: null }
			},
			{
				enabled: true,
				deletedAt: null,
				module: { key: 'users', active: true, deletedAt: null }
			},
			{
				enabled: false,
				deletedAt: null,
				module: { key: 'audit', active: true, deletedAt: null }
			},
			{
				enabled: true,
				deletedAt: new Date('2026-01-01'),
				module: { key: 'roles', active: true, deletedAt: null }
			}
		]
	}

	beforeEach(() => {
		resetTestSingletons()
		vi.clearAllMocks()
		configValues['stripe.secretKey'] = 'sk_test_123'
		configValues['stripe.webhookSecret'] = 'whsec_123'
		billingRepo.hasProcessedEvent.mockResolvedValue(false)
		billingRepo.findPlanByStripePriceId.mockResolvedValue(proPlan)
		billingRepo.findPlanByKey.mockResolvedValue(freePlan)
		organizationRepo.findById.mockResolvedValue(organization)
		organizationRepo.update.mockResolvedValue(organization)
		moduleRepo.findByKey.mockImplementation((key: string) =>
			Promise.resolve(moduleByKey[key] ?? null)
		)
		membershipRepo.findAll.mockResolvedValue([membershipWithModules])
		membershipRepo.activateModule.mockResolvedValue({})
		membershipRepo.deactivateModule.mockResolvedValue(true)
		billingRepo.recordProcessedEvent.mockResolvedValue(undefined)
	})

	afterEach(() => {
		resetTestSingletons()
	})

	it('throws BadRequestError when Stripe is not configured', async () => {
		configValues['stripe.webhookSecret'] = ''

		await expect(
			new BillingWebhookUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
		expect(constructEvent).not.toHaveBeenCalled()
	})

	it('throws UnauthorizedError when the signature is invalid', async () => {
		constructEvent.mockImplementation(() => {
			throw new Error('bad signature')
		})

		await expect(
			new BillingWebhookUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(UnauthorizedError)
	})

	it('constructs the event with the configured secrets', async () => {
		constructEvent.mockReturnValue(subscriptionEvent('invoice.paid', {}))

		await new BillingWebhookUseCase(makeContainer()).run(makeJob())

		expect(Stripe).toHaveBeenCalledWith('sk_test_123')
		expect(constructEvent).toHaveBeenCalledWith(
			'raw-body',
			'stripe-sig',
			'whsec_123'
		)
	})

	it('returns early for already processed events', async () => {
		billingRepo.hasProcessedEvent.mockResolvedValue(true)
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.created', subscription)
		)

		const result = await new BillingWebhookUseCase(makeContainer()).run(
			makeJob()
		)

		expect(result.data).toEqual({ received: true })
		expect(organizationRepo.update).not.toHaveBeenCalled()
		expect(billingRepo.recordProcessedEvent).not.toHaveBeenCalled()
	})

	it('throws BadRequestError when subscription metadata lacks organizationId', async () => {
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.created', {
				...subscription,
				metadata: {}
			})
		)

		await expect(
			new BillingWebhookUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
		expect(billingRepo.recordProcessedEvent).not.toHaveBeenCalled()
	})

	it('throws BadRequestError when the organization does not exist', async () => {
		organizationRepo.findById.mockResolvedValue(null)
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.updated', subscription)
		)

		await expect(
			new BillingWebhookUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('throws BadRequestError when the price is not mapped to a plan', async () => {
		billingRepo.findPlanByStripePriceId.mockResolvedValue(null)
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.created', subscription)
		)

		await expect(
			new BillingWebhookUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
		expect(billingRepo.recordProcessedEvent).not.toHaveBeenCalled()
	})

	it('syncs organization plan and membership modules on subscription.created', async () => {
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.created', subscription)
		)

		const result = await new BillingWebhookUseCase(makeContainer()).run(
			makeJob()
		)

		expect(organizationRepo.update).toHaveBeenCalledWith('org-1', {
			planType: 'pro',
			config: { existing: true, stripeCustomerId: 'cus_123' }
		})
		expect(membershipRepo.findAll).toHaveBeenCalledWith('org-1')
		expect(membershipRepo.activateModule).toHaveBeenCalledWith(
			'm1',
			'mod-billing'
		)
		expect(membershipRepo.activateModule).toHaveBeenCalledWith('m1', 'mod-core')
		expect(membershipRepo.deactivateModule).toHaveBeenCalledWith(
			'm1',
			'mod-users'
		)
		expect(membershipRepo.activateModule).toHaveBeenCalledTimes(2)
		expect(membershipRepo.deactivateModule).toHaveBeenCalledTimes(1)
		expect(billingRepo.recordProcessedEvent).toHaveBeenCalledWith(
			'evt_1',
			'customer.subscription.created'
		)
		expect(result.data).toEqual({ received: true })
		expect(result.metadata?.attempts).toBe(1)
	})

	it('handles customer objects in subscription.customer', async () => {
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.updated', {
				...subscription,
				customer: { id: 'cus_obj' }
			})
		)

		await new BillingWebhookUseCase(makeContainer()).run(makeJob())

		expect(organizationRepo.update).toHaveBeenCalledWith(
			'org-1',
			expect.objectContaining({
				config: expect.objectContaining({ stripeCustomerId: 'cus_obj' })
			})
		)
	})

	it('downgrades to the free plan on subscription.deleted', async () => {
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.deleted', subscription)
		)

		await new BillingWebhookUseCase(makeContainer()).run(makeJob())

		expect(billingRepo.findPlanByKey).toHaveBeenCalledWith('free')
		expect(organizationRepo.update).toHaveBeenCalledWith('org-1', {
			planType: 'free',
			config: { existing: true, stripeCustomerId: 'cus_123' }
		})
		expect(membershipRepo.activateModule).toHaveBeenCalledWith('m1', 'mod-core')
		expect(membershipRepo.deactivateModule).toHaveBeenCalledWith(
			'm1',
			'mod-billing'
		)
		expect(membershipRepo.deactivateModule).toHaveBeenCalledWith(
			'm1',
			'mod-users'
		)
		expect(billingRepo.recordProcessedEvent).toHaveBeenCalledWith(
			'evt_1',
			'customer.subscription.deleted'
		)
	})

	it('records subscription.deleted without organizationId without touching repos', async () => {
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.deleted', {
				...subscription,
				metadata: {}
			})
		)

		const result = await new BillingWebhookUseCase(makeContainer()).run(
			makeJob()
		)

		expect(organizationRepo.findById).not.toHaveBeenCalled()
		expect(billingRepo.recordProcessedEvent).toHaveBeenCalledWith(
			'evt_1',
			'customer.subscription.deleted'
		)
		expect(result.data).toEqual({ received: true })
	})

	it('only records the event for unrelated event types', async () => {
		constructEvent.mockReturnValue(
			subscriptionEvent('invoice.paid', { id: 'in_1' })
		)

		const result = await new BillingWebhookUseCase(makeContainer()).run(
			makeJob()
		)

		expect(organizationRepo.findById).not.toHaveBeenCalled()
		expect(billingRepo.recordProcessedEvent).toHaveBeenCalledWith(
			'evt_1',
			'invoice.paid'
		)
		expect(result.data).toEqual({ received: true })
	})

	it('handles memberships without a modules array', async () => {
		membershipRepo.findAll.mockResolvedValue([{ id: 'm3' }])
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.created', subscription)
		)

		await new BillingWebhookUseCase(makeContainer()).run(makeJob())

		expect(membershipRepo.activateModule).toHaveBeenCalledWith(
			'm3',
			'mod-billing'
		)
		expect(membershipRepo.deactivateModule).not.toHaveBeenCalled()
	})

	it('skips modules missing from the repository during sync', async () => {
		const planWithMissingModule: Plan = {
			...proPlan,
			modules: ['billing', 'ghost-plan-module']
		}
		billingRepo.findPlanByStripePriceId.mockResolvedValue(
			planWithMissingModule
		)
		membershipRepo.findAll.mockResolvedValue([
			{
				id: 'm4',
				modules: [
					{
						enabled: true,
						deletedAt: null,
						module: { key: 'ghost-member-module' }
					}
				]
			}
		])
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.created', subscription)
		)

		await new BillingWebhookUseCase(makeContainer()).run(makeJob())

		expect(membershipRepo.activateModule).toHaveBeenCalledTimes(1)
		expect(membershipRepo.activateModule).toHaveBeenCalledWith(
			'm4',
			'mod-billing'
		)
		expect(membershipRepo.deactivateModule).not.toHaveBeenCalled()
	})

	it('throws BadRequestError when the subscription has no price', async () => {
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.created', {
				...subscription,
				items: { data: [] }
			})
		)

		await expect(
			new BillingWebhookUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
		expect(billingRepo.findPlanByStripePriceId).not.toHaveBeenCalled()
		expect(billingRepo.recordProcessedEvent).not.toHaveBeenCalled()
	})

	it('records subscription.deleted when the organization no longer exists', async () => {
		organizationRepo.findById.mockResolvedValue(null)
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.deleted', subscription)
		)

		const result = await new BillingWebhookUseCase(makeContainer()).run(
			makeJob()
		)

		expect(organizationRepo.update).not.toHaveBeenCalled()
		expect(billingRepo.findPlanByKey).not.toHaveBeenCalled()
		expect(billingRepo.recordProcessedEvent).toHaveBeenCalledWith(
			'evt_1',
			'customer.subscription.deleted'
		)
		expect(result.data).toEqual({ received: true })
	})

	it('skips module sync on subscription.deleted when no free plan exists', async () => {
		billingRepo.findPlanByKey.mockResolvedValue(null)
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.deleted', {
				...subscription,
				customer: { id: 'cus_obj_deleted' }
			})
		)

		await new BillingWebhookUseCase(makeContainer()).run(makeJob())

		expect(organizationRepo.update).toHaveBeenCalledWith(
			'org-1',
			expect.objectContaining({
				config: expect.objectContaining({
					stripeCustomerId: 'cus_obj_deleted'
				})
			})
		)
		expect(membershipRepo.findAll).not.toHaveBeenCalled()
		expect(billingRepo.recordProcessedEvent).toHaveBeenCalledWith(
			'evt_1',
			'customer.subscription.deleted'
		)
	})

	it('activates plan modules without deactivating when membership has none', async () => {
		membershipRepo.findAll.mockResolvedValue([{ id: 'm2', modules: [] }])
		constructEvent.mockReturnValue(
			subscriptionEvent('customer.subscription.created', subscription)
		)

		await new BillingWebhookUseCase(makeContainer()).run(makeJob())

		expect(membershipRepo.activateModule).toHaveBeenCalledWith(
			'm2',
			'mod-billing'
		)
		expect(membershipRepo.activateModule).toHaveBeenCalledWith('m2', 'mod-core')
		expect(membershipRepo.deactivateModule).not.toHaveBeenCalled()
	})
})
