import { DatabaseClientsMap } from '@/infrastructure/databaseManager'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { Logger } from 'pino'
import { BillingRepositoryInterface } from '../entities/BillingRepositoryInterface'
import { Plan } from '../entities/Plan'

/**
 * @class BillingRepository
 * @description Provides methods to interact with billing-related data in the database, including plans and processed Stripe events.
 */
export class BillingRepository implements BillingRepositoryInterface {
	private readonly logger: Logger

	constructor(
		private readonly db: DatabaseClientsMap['postgres'],
		container: DependencyContainer
	) {
		this.logger = container.logger
		this.logger.debug('Repository initialized: billing')
	}

	private mapPlan(record: {
		id: string
		key: string
		name: string
		stripePriceId: string | null
		modules: unknown
		limits: unknown
		rank: number
		active: boolean
		createdAt: Date
		updatedAt: Date
		deletedAt: Date | null
	}): Plan {
		return {
			id: record.id,
			key: record.key,
			name: record.name,
			stripePriceId: record.stripePriceId,
			modules: Array.isArray(record.modules)
				? record.modules.filter(
						(module): module is string => typeof module === 'string'
					)
				: [],
			limits:
				typeof record.limits === 'object' &&
				record.limits !== null &&
				!Array.isArray(record.limits)
					? (record.limits as Record<string, unknown>)
					: {},
			rank: record.rank,
			active: record.active,
			createdAt: record.createdAt,
			updatedAt: record.updatedAt,
			deletedAt: record.deletedAt
		}
	}

	async findActivePlans(): Promise<Plan[]> {
		const records = await this.db.plan.findMany({
			where: { active: true, deletedAt: null },
			orderBy: [{ rank: 'asc' }, { name: 'asc' }]
		})
		return records.map(record => this.mapPlan(record))
	}

	async findPlanByKey(key: string): Promise<Plan | null> {
		const record = await this.db.plan.findFirst({
			where: { key, active: true, deletedAt: null }
		})
		return record ? this.mapPlan(record) : null
	}

	async findPlanByStripePriceId(stripePriceId: string): Promise<Plan | null> {
		const record = await this.db.plan.findFirst({
			where: { stripePriceId, active: true, deletedAt: null }
		})
		return record ? this.mapPlan(record) : null
	}

	async hasProcessedEvent(stripeEventId: string): Promise<boolean> {
		const record = await this.db.billingEvent.findUnique({
			where: { stripeEventId },
			select: { id: true }
		})
		return record !== null
	}

	async recordProcessedEvent(
		stripeEventId: string,
		type: string
	): Promise<void> {
		await this.db.billingEvent.create({
			data: { stripeEventId, type },
			select: { id: true }
		})
	}
}
