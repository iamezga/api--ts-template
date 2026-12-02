import { BadRequestError } from '@/errors'
import { UseCase } from '@/lib/UseCase'
import { assertTenantScope } from '@/lib/assertTenantScope'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobInterface } from '@/types/job/JobInterface'
import { UseCasePermissionValidationData } from '@/types/useCase/UseCasePermissionValidationData'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import Stripe from 'stripe'
import { BillingPortalJobInterface } from './BillingPortalJobInterface'

/**
 * @class BillingPortalUseCase
 * @description Handles the creation of Stripe billing portal sessions for organizations.
 * Ensures the user has an active membership and the organization has a Stripe customer ID before generating the session URL.
 */
export class BillingPortalUseCase extends UseCase<BillingPortalJobInterface> {
	static readonly permission = 'billing.portal'

	static async getPermissionValidationData(
		job: JobInterface,
		_container: DependencyContainer
	): Promise<UseCasePermissionValidationData> {
		return this.buildPermissionSchema(this.permission, job)
	}

	public async run(
		job: BillingPortalJobInterface
	): Promise<UseCaseResponseInterface<{ url: string }>> {
		const membership = job.getUser().membership
		if (!membership) {
			throw new BadRequestError('An active membership is required')
		}
		assertTenantScope(job, membership.organization.id)

		const organization = await this.container.repositoryManager
			.get('organization')
			.findById(membership.organization.id)
		const customerId =
			typeof organization?.config?.stripeCustomerId === 'string'
				? organization.config.stripeCustomerId
				: undefined
		if (!customerId) {
			throw new BadRequestError('Organization has no Stripe customer')
		}

		const secretKey = this.container.config.get('stripe.secretKey')
		if (!secretKey) {
			throw new BadRequestError('Stripe billing is not configured')
		}

		const session = await new Stripe(secretKey).billingPortal.sessions.create({
			customer: customerId,
			return_url: `${this.container.config.get('front.url')}/billing`
		})

		return {
			data: { url: session.url },
			metadata: { attempts: job.getAttempts() }
		}
	}
}
