import { BadRequestError, UnauthorizedError } from '@/errors'
import { UseCase } from '@/lib/UseCase'
import { UseCaseResponseInterface } from '@/types/useCase/UseCaseResponseInterface'
import Stripe from 'stripe'
import { Plan } from '../../entities/Plan'
import { BillingWebhookJobInterface } from './BillingWebhookJobInterface'

/**
 * @class BillingWebhookUseCase
 * @description Handles Stripe webhook events related to billing.
 * Processes subscription creation, updates, and deletions, synchronizing organization plans and membership modules accordingly.
 */
export class BillingWebhookUseCase extends UseCase<BillingWebhookJobInterface> {
	private async syncMembershipModules(
		organizationId: string,
		plan: Plan
	): Promise<void> {
		const moduleRepository = this.container.repositoryManager.get('module')
		const membershipRepository =
			this.container.repositoryManager.get('membership')
		const memberships = await membershipRepository.findAll(organizationId)

		for (const membership of memberships) {
			const enabledKeys = new Set(
				(membership.modules ?? [])
					.filter(entry => entry.enabled && !entry.deletedAt)
					.map(entry => entry.module.key)
			)

			for (const moduleKey of plan.modules) {
				const module = await moduleRepository.findByKey(moduleKey)
				if (module) {
					await membershipRepository.activateModule(membership.id, module.id)
					enabledKeys.delete(moduleKey)
				}
			}

			for (const moduleKey of enabledKeys) {
				const module = await moduleRepository.findByKey(moduleKey)
				if (module) {
					await membershipRepository.deactivateModule(membership.id, module.id)
				}
			}
		}
	}

	public async run(
		job: BillingWebhookJobInterface
	): Promise<UseCaseResponseInterface<{ received: boolean }>> {
		const webhookSecret = this.container.config.get('stripe.webhookSecret')
		const secretKey = this.container.config.get('stripe.secretKey')
		if (!webhookSecret || !secretKey) {
			throw new BadRequestError('Stripe webhook is not configured')
		}

		const { rawBody, signature } = job.getData()
		let event: Stripe.Event
		try {
			event = new Stripe(secretKey).webhooks.constructEvent(
				rawBody,
				signature,
				webhookSecret
			)
		} catch {
			throw new UnauthorizedError('Invalid Stripe webhook signature')
		}

		const billingRepository = this.container.repositoryManager.get('billing')
		if (await billingRepository.hasProcessedEvent(event.id)) {
			return {
				data: { received: true },
				metadata: { attempts: job.getAttempts() }
			}
		}

		if (
			event.type === 'customer.subscription.created' ||
			event.type === 'customer.subscription.updated'
		) {
			const subscription = event.data.object as Stripe.Subscription
			const organizationId =
				typeof subscription.metadata.organizationId === 'string'
					? subscription.metadata.organizationId
					: null
			if (!organizationId) {
				throw new BadRequestError(
					'Stripe subscription is missing organizationId metadata'
				)
			}

			const organizationRepository =
				this.container.repositoryManager.get('organization')
			const organization = await organizationRepository.findById(organizationId)
			if (!organization) {
				throw new BadRequestError('Organization not found')
			}

			const priceId = subscription.items.data[0]?.price.id
			const plan = priceId
				? await billingRepository.findPlanByStripePriceId(priceId)
				: null
			if (!plan) {
				throw new BadRequestError(
					'Stripe subscription price is not mapped to a plan'
				)
			}

			await organizationRepository.update(organizationId, {
				planType: plan.key,
				config: {
					...organization.config,
					stripeCustomerId:
						typeof subscription.customer === 'string'
							? subscription.customer
							: subscription.customer.id
				}
			})
			await this.syncMembershipModules(organizationId, plan)
		} else if (event.type === 'customer.subscription.deleted') {
			const subscription = event.data.object as Stripe.Subscription
			const organizationId =
				typeof subscription.metadata.organizationId === 'string'
					? subscription.metadata.organizationId
					: null
			if (organizationId) {
				const organizationRepository =
					this.container.repositoryManager.get('organization')
				const organization =
					await organizationRepository.findById(organizationId)
				if (organization) {
					const freePlan = await billingRepository.findPlanByKey('free')
					await organizationRepository.update(organizationId, {
						planType: 'free',
						config: {
							...organization.config,
							stripeCustomerId:
								typeof subscription.customer === 'string'
									? subscription.customer
									: subscription.customer.id
						}
					})
					if (freePlan) {
						await this.syncMembershipModules(organizationId, freePlan)
					}
				}
			}
		}

		await billingRepository.recordProcessedEvent(event.id, event.type)
		return {
			data: { received: true },
			metadata: { attempts: job.getAttempts() }
		}
	}
}
