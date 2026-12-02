import { DatabaseClientsMap } from '@/infrastructure/databaseManager'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { Logger } from 'pino'
import { Mock, Mocked, vi } from 'vitest'
import { BillingRepository } from './BillingRepository'

describe('BillingRepository', () => {
	let repository: BillingRepository
	let dbMock: Partial<DatabaseClientsMap['postgres']>
	let loggerMock: Mocked<Logger>

	const planRecord = {
		id: 'plan-1',
		key: 'pro',
		name: 'Pro',
		stripePriceId: 'price_pro',
		modules: ['billing', 'core', 42, null],
		limits: { seats: 5 },
		rank: 1,
		active: true,
		createdAt: new Date('2026-12-01'),
		updatedAt: new Date('2026-12-01'),
		deletedAt: null
	}

	beforeEach(() => {
		dbMock = {
			plan: {
				findMany: vi.fn(),
				findFirst: vi.fn()
			} as unknown as DatabaseClientsMap['postgres']['plan'],
			billingEvent: {
				findUnique: vi.fn(),
				create: vi.fn()
			} as unknown as DatabaseClientsMap['postgres']['billingEvent']
		}
		loggerMock = {
			info: vi.fn(),
			error: vi.fn(),
			warn: vi.fn(),
			debug: vi.fn()
		} as unknown as Mocked<Logger>
		const containerMock = {
			logger: loggerMock
		} as unknown as DependencyContainer
		repository = new BillingRepository(
			dbMock as unknown as DatabaseClientsMap['postgres'],
			containerMock
		)
	})

	describe('findActivePlans', () => {
		it('returns mapped active plans ordered by rank and name', async () => {
			;(dbMock.plan!.findMany as Mock).mockResolvedValue([planRecord])

			const result = await repository.findActivePlans()

			expect(dbMock.plan!.findMany).toHaveBeenCalledWith({
				where: { active: true, deletedAt: null },
				orderBy: [{ rank: 'asc' }, { name: 'asc' }]
			})
			expect(result).toHaveLength(1)
			expect(result[0]).toEqual({
				id: 'plan-1',
				key: 'pro',
				name: 'Pro',
				stripePriceId: 'price_pro',
				modules: ['billing', 'core'],
				limits: { seats: 5 },
				rank: 1,
				active: true,
				createdAt: planRecord.createdAt,
				updatedAt: planRecord.updatedAt,
				deletedAt: null
			})
		})

		it('returns an empty array when no plans exist', async () => {
			;(dbMock.plan!.findMany as Mock).mockResolvedValue([])

			expect(await repository.findActivePlans()).toEqual([])
		})
	})

	describe('findPlanByKey', () => {
		it('returns the mapped plan when found', async () => {
			;(dbMock.plan!.findFirst as Mock).mockResolvedValue(planRecord)

			const result = await repository.findPlanByKey('pro')

			expect(dbMock.plan!.findFirst).toHaveBeenCalledWith({
				where: { key: 'pro', active: true, deletedAt: null }
			})
			expect(result?.key).toBe('pro')
			expect(result?.stripePriceId).toBe('price_pro')
		})

		it('returns null when the plan does not exist', async () => {
			;(dbMock.plan!.findFirst as Mock).mockResolvedValue(null)

			expect(await repository.findPlanByKey('missing')).toBeNull()
		})
	})

	describe('findPlanByStripePriceId', () => {
		it('returns the mapped plan when found', async () => {
			;(dbMock.plan!.findFirst as Mock).mockResolvedValue(planRecord)

			const result = await repository.findPlanByStripePriceId('price_pro')

			expect(dbMock.plan!.findFirst).toHaveBeenCalledWith({
				where: {
					stripePriceId: 'price_pro',
					active: true,
					deletedAt: null
				}
			})
			expect(result?.id).toBe('plan-1')
		})

		it('returns null when no plan matches the price', async () => {
			;(dbMock.plan!.findFirst as Mock).mockResolvedValue(null)

			expect(
				await repository.findPlanByStripePriceId('price_unknown')
			).toBeNull()
		})
	})

	describe('mapPlan edge cases', () => {
		it('defaults modules and limits for malformed JSON values', async () => {
			;(dbMock.plan!.findFirst as Mock).mockResolvedValue({
				...planRecord,
				modules: 'not-an-array',
				limits: ['not', 'an', 'object']
			})

			const result = await repository.findPlanByKey('pro')

			expect(result?.modules).toEqual([])
			expect(result?.limits).toEqual({})
		})
	})

	describe('hasProcessedEvent', () => {
		it('returns true when the event was already processed', async () => {
			;(dbMock.billingEvent!.findUnique as Mock).mockResolvedValue({
				id: 'be-1'
			})

			expect(await repository.hasProcessedEvent('evt_1')).toBe(true)
			expect(dbMock.billingEvent!.findUnique).toHaveBeenCalledWith({
				where: { stripeEventId: 'evt_1' },
				select: { id: true }
			})
		})

		it('returns false when the event is unknown', async () => {
			;(dbMock.billingEvent!.findUnique as Mock).mockResolvedValue(null)

			expect(await repository.hasProcessedEvent('evt_unknown')).toBe(false)
		})
	})

	describe('recordProcessedEvent', () => {
		it('creates a billing event record', async () => {
			;(dbMock.billingEvent!.create as Mock).mockResolvedValue({
				id: 'be-1'
			})

			await repository.recordProcessedEvent('evt_1', 'invoice.paid')

			expect(dbMock.billingEvent!.create).toHaveBeenCalledWith({
				data: { stripeEventId: 'evt_1', type: 'invoice.paid' },
				select: { id: true }
			})
		})
	})
})
