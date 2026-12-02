import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { UserListJobInterface } from './UserListJobInterface'
import { UserListUseCase } from './UserListUseCase'

describe('UserListUseCase', () => {
	const userRepo = { findMany: vi.fn() }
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
					if (name === 'user') return userRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		}) as unknown as DependencyContainer

	const makeJob = (data: Record<string, unknown>): UserListJobInterface =>
		({
			getData: () => data,
			getAttempts: () => 1,
			getUser: () => ({
				id: 'actor-1',
				membership: {
					id: 'membership-1',
					organization: { id: 'org-1', name: 'Org', timezone: 'UTC', scope: 'TENANT' },
					role: { id: 'role-1', name: 'admin', label: 'Admin', scope: 'TENANT' },
					permissions: { 'user.list': {} }
				}
			}),
			logger
		}) as unknown as UserListJobInterface

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
		vi.clearAllMocks()
	})

	afterEach(() => {
		resetContainer()
		resetRepositoryManager()
	})

	it('has the user.list permission', () => {
		expect(UserListUseCase.permission).toBe('user.list')
	})

	it('returns a typed paginated response with tenant filters', async () => {
		const paginated = {
			items: [],
			pagination: {
				currentPage: 2,
				totalPages: 3,
				totalItems: 41,
				itemsPerPage: 10,
				hasNextPage: true,
				hasPreviousPage: true
			}
		}
		userRepo.findMany.mockResolvedValue(paginated)

		const result = await new UserListUseCase(makeContainer()).run(
			makeJob({
				page: 2,
				limit: 10,
				sortBy: 'email',
				sortOrder: 'desc',
				status: 'active',
				email: 'example'
			})
		)

		expect(userRepo.findMany).toHaveBeenCalledWith(
			{
				organizationId: 'org-1',
				status: 'active',
				email: 'example'
			},
			{
				page: 2,
				limit: 10,
				sortBy: 'email',
				sortOrder: 'desc',
				skip: 10
			}
		)
		expect(result.data).toEqual(paginated)
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'user.list': true } }
			})
		} as unknown as UserListJobInterface

		const result = await UserListUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'user.list' })
	})
})
