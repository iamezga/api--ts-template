import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { RoleListJobInterface } from './RoleListJobInterface'
import { RoleListUseCase } from './RoleListUseCase'

describe('RoleListUseCase', () => {
	const roleRepo = { findMany: vi.fn() }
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
					if (name === 'role') return roleRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		}) as unknown as DependencyContainer

	const makeJob = (data: Record<string, unknown> = {}): RoleListJobInterface =>
		({
			getData: () => data,
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-1',
				membership: {
					id: 'membership-1',
					organization: { id: 'org-1', name: 'Org', timezone: 'UTC', scope: 'TENANT' },
					role: { id: 'role-1', name: 'admin', label: 'Admin', scope: 'TENANT' },
					permissions: { 'role.list': {} }
				}
			}),
			logger
		}) as unknown as RoleListJobInterface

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

	it('has the role.list permission', () => {
		expect(RoleListUseCase.permission).toBe('role.list')
	})

	it('returns a paginated list scoped to the organization', async () => {
		roleRepo.findMany.mockResolvedValue(paginatedResult)

		const result = await new RoleListUseCase(makeContainer()).run(
			makeJob({ page: 1, limit: 10 })
		)

		expect(roleRepo.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ organizationId: 'org-1' }),
			expect.any(Object)
		)
		expect(result.data).toEqual(paginatedResult)
	})

	it('passes optional filters to the repository', async () => {
		roleRepo.findMany.mockResolvedValue(paginatedResult)

		await new RoleListUseCase(makeContainer()).run(makeJob({ name: 'admin', scope: 'TENANT' }))

		expect(roleRepo.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ name: 'admin', scope: 'TENANT' }),
			expect.any(Object)
		)
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'role.list': true } }
			})
		} as unknown as RoleListJobInterface

		const result = await RoleListUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'role.list' })
	})
})
