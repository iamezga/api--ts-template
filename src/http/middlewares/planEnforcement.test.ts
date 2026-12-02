import { NextFunction, Request, Response } from 'express'
import { vi } from 'vitest'
import { getContainer } from '@/core/dependencyContainer'
import { AppError, ForbiddenError, HttpStatusCode } from '@/errors'
import { JobInterface } from '@/types/job/JobInterface'
import { planEnforcement } from './planEnforcement'

vi.mock('@/core/dependencyContainer', () => ({
	getContainer: vi.fn()
}))

describe('planEnforcement', () => {
	let req: Partial<Request>
	let res: Partial<Response>
	let next: ReturnType<typeof vi.fn>

	const organizationRepo = { findById: vi.fn() }
	const billingRepo = { findPlanByKey: vi.fn() }

	const setJob = (membership: unknown) => {
		res.locals = {
			job: {
				getUser: () => ({ membership })
			} as unknown as JobInterface
		} as Response['locals']
	}

	const tenantMembership = {
		id: 'm1',
		organization: { id: 'org-1', name: 'Org', scope: 'TENANT' }
	}

	const plan = (key: string, rank: number) => ({
		id: `plan-${key}`,
		key,
		name: key,
		stripePriceId: null,
		modules: [],
		limits: {},
		rank,
		active: true,
		createdAt: new Date(),
		updatedAt: new Date(),
		deletedAt: null
	})

	const organization = {
		id: 'org-1',
		planType: 'pro',
		config: {}
	}

	const run = (requiredPlanKey = 'pro') =>
		planEnforcement(requiredPlanKey)(
			req as Request,
			res as Response,
			next as NextFunction
		)

	beforeEach(() => {
		req = {}
		res = { locals: {} as Response['locals'] }
		next = vi.fn()
		vi.clearAllMocks()

		;(getContainer as ReturnType<typeof vi.fn>).mockReturnValue({
			repositoryManager: {
				get: (name: string) => {
					if (name === 'organization') return organizationRepo
					if (name === 'billing') return billingRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		})

		organizationRepo.findById.mockResolvedValue(organization)
		billingRepo.findPlanByKey.mockImplementation((key: string) =>
			Promise.resolve(
				key === 'pro' ? plan('pro', 2) : key === 'free' ? plan('free', 0) : null
			)
		)
	})

	it('calls next with an AppError when job is missing', async () => {
		await run()

		const errorArg = next.mock.calls[0][0]
		expect(errorArg).toBeInstanceOf(AppError)
		expect(errorArg.statusCode).toBe(HttpStatusCode.INTERNAL_SERVER_ERROR)
	})

	it('calls next with ForbiddenError when membership is missing', async () => {
		setJob(undefined)
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('calls next immediately for SYSTEM-scoped organizations', async () => {
		setJob({
			organization: { id: 'org-sys', name: 'Sys', scope: 'SYSTEM' }
		})
		await run()

		expect(next).toHaveBeenCalledWith()
		expect(organizationRepo.findById).not.toHaveBeenCalled()
	})

	it('calls next with ForbiddenError when the organization is not found', async () => {
		setJob(tenantMembership)
		organizationRepo.findById.mockResolvedValue(null)
		await run()

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('calls next with AppError when the required plan is not configured', async () => {
		setJob(tenantMembership)
		await run('enterprise')

		const errorArg = next.mock.calls[0][0]
		expect(errorArg).toBeInstanceOf(AppError)
		expect(errorArg.statusCode).toBe(HttpStatusCode.INTERNAL_SERVER_ERROR)
	})

	it('calls next with ForbiddenError when the current plan rank is lower', async () => {
		setJob(tenantMembership)
		organizationRepo.findById.mockResolvedValue({
			...organization,
			planType: 'free'
		})
		billingRepo.findPlanByKey.mockImplementation((key: string) =>
			Promise.resolve(key === 'pro' ? plan('pro', 2) : plan('free', 0))
		)
		await run('pro')

		expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError))
	})

	it('falls back to the free plan when organization.planType is empty', async () => {
		setJob(tenantMembership)
		organizationRepo.findById.mockResolvedValue({
			...organization,
			planType: null
		})
		billingRepo.findPlanByKey.mockImplementation((key: string) =>
			Promise.resolve(key === 'pro' ? plan('pro', 2) : plan('free', 0))
		)
		await run('free')

		expect(next).toHaveBeenCalledWith()
	})

	it('calls next when the current plan rank meets the requirement', async () => {
		setJob(tenantMembership)
		await run('pro')

		expect(organizationRepo.findById).toHaveBeenCalledWith('org-1')
		expect(billingRepo.findPlanByKey).toHaveBeenCalledWith('pro')
		expect(billingRepo.findPlanByKey).toHaveBeenCalledWith('pro')
		expect(next).toHaveBeenCalledWith()
	})
})
