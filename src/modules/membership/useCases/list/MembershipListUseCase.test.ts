import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { MembershipListJobInterface } from './MembershipListJobInterface'
import { MembershipListUseCase } from './MembershipListUseCase'

describe('MembershipListUseCase', () => {
	const membershipRepo = { findMany: vi.fn() }
	const logger = {
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn(),
		child: vi.fn().mockReturnThis()
	} as unknown as Logger

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: {
				get: (name: string) => {
					if (name === 'membership') return membershipRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		}) as unknown as DependencyContainer

	const makeJob = (
		data: Record<string, unknown> = {}
	): MembershipListJobInterface =>
		({
			getData: () => data,
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-1',
				membership: {
					id: 'membership-1',
					organization: {
						id: 'org-1',
						name: 'Org',
						timezone: 'UTC',
						scope: 'TENANT'
					},
					role: {
						id: 'role-1',
						name: 'admin',
						label: 'Admin',
						scope: 'TENANT'
					},
					permissions: { 'membership.list': {} }
				}
			}),
			logger
		}) as unknown as MembershipListJobInterface

	const paginatedResult = {
		items: [],
		pagination: {
			currentPage: 1,
			totalPages: 1,
			totalItems: 0,
			itemsPerPage: 10,
			hasNextPage: false,
			hasPreviousPage: false
		}
	}

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
		vi.clearAllMocks()
	})

	afterEach(() => {
		resetContainer()
		resetRepositoryManager()
	})

	it('has the membership.list permission', () => {
		expect(MembershipListUseCase.permission).toBe('membership.list')
	})

	it('exposes explicit permission and validation schema', async () => {
		const result = await MembershipListUseCase.getPermissionValidationData(
			{
				getUser: () => ({
					membership: {
						permissions: { 'membership.list': { key: 'membership.list' } }
					}
				})
			} as unknown as MembershipListJobInterface,
			{} as unknown as DependencyContainer
		)

		expect(result).toEqual({
			schema: {
				permission: { type: 'enum', values: ['membership.list'] }
			},
			data: { permission: 'membership.list' }
		})
	})

	it('returns a paginated list scoped to the organization', async () => {
		membershipRepo.findMany.mockResolvedValue(paginatedResult)

		const result = await new MembershipListUseCase(makeContainer()).run(
			makeJob({ page: 1 })
		)

		expect(membershipRepo.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ organizationId: 'org-1' }),
			expect.any(Object)
		)
		expect(result.data).toEqual(paginatedResult)
	})

	it('passes optional filters to the repository', async () => {
		membershipRepo.findMany.mockResolvedValue(paginatedResult)

		await new MembershipListUseCase(makeContainer()).run(
			makeJob({ status: 'active', userId: 'u-1' })
		)

		expect(membershipRepo.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ status: 'active', userId: 'u-1' }),
			expect.any(Object)
		)
	})
})
