import { BadRequestError } from '@/errors'
import { UseCase } from '@/lib/UseCase'
import { assertTenantScope } from '@/lib/assertTenantScope'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import Stripe from 'stripe'
import { BillingCheckoutJobInterface } from './BillingCheckoutJobInterface'

/**
 * @class BillingCheckoutUseCase
 * @description Handles the creation of Stripe checkout sessions for subscription plans.
 * Ensures the user has an active membership and the organization has a Stripe customer ID before generating the checkout session URL.
 */
export class BillingCheckoutUseCase extends UseCase<BillingCheckoutJobInterface> {
	static readonly permission = 'billing.checkout'

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: BillingCheckoutJobInterface
	): Promise<UseCaseResponseInterface<{ url: string }>> {
		const membership = job.getUser().membership
		if (!membership) {
			throw new BadRequestError('An active membership is required')
		}
		assertTenantScope(job, membership.organization.id)

		const plan = await this.container.repositoryManager
			.get('billing')
			.findPlanByKey(job.getData().planKey)
		if (!plan?.stripePriceId) {
			throw new BadRequestError('Plan is not available for Stripe checkout')
		}

		const secretKey = this.container.config.get('stripe.secretKey')
		if (!secretKey) {
			throw new BadRequestError('Stripe billing is not configured')
		}

		const organization = await this.container.repositoryManager
			.get('organization')
			.findById(membership.organization.id)
		if (!organization) {
			throw new BadRequestError('Organization not found')
		}

		const stripe = new Stripe(secretKey)
		const customerId =
			typeof organization.config?.stripeCustomerId === 'string'
				? organization.config.stripeCustomerId
				: undefined
		const session = await stripe.checkout.sessions.create({
			mode: 'subscription',
			client_reference_id: organization.id,
			customer: customerId,
			customer_email: customerId ? undefined : job.getUser().email,
			line_items: [{ price: plan.stripePriceId, quantity: 1 }],
			success_url: `${this.container.config.get('front.url')}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
			cancel_url: `${this.container.config.get('front.url')}/billing/cancel`,
			subscription_data: {
				metadata: { organizationId: organization.id }
			}
		})

		if (!session.url) {
			throw new BadRequestError('Stripe did not return a checkout URL')
		}

		return {
			data: { url: session.url },
			metadata: { attempts: job.getAttempts() }
		}
	}
}
