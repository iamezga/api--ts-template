import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { PermissionListJobInterface } from './PermissionListJobInterface'
import { PermissionListUseCase } from './PermissionListUseCase'

describe('PermissionListUseCase', () => {
	const permissionRepo = { findMany: vi.fn() }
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
					if (name === 'permission') return permissionRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		}) as unknown as DependencyContainer

	const makeJob = (data: Record<string, unknown> = {}): PermissionListJobInterface =>
		({
			getData: () => data,
			getAttempts: () => 1,
			logger
		}) as unknown as PermissionListJobInterface

	const paginatedResult = {
		items: [],
		pagination: {
			currentPage: 1,
			totalPages: 1,
			totalItems: 0,
			itemsPerPage: 20,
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

	it('has the permission.list permission', () => {
		expect(PermissionListUseCase.permission).toBe('permission.list')
	})

	it('returns a paginated list with normalized pagination', async () => {
		permissionRepo.findMany.mockResolvedValue(paginatedResult)

		const result = await new PermissionListUseCase(makeContainer()).run(
			makeJob({ page: 2, limit: 10, sortBy: 'key', sortOrder: 'desc' })
		)

		expect(permissionRepo.findMany).toHaveBeenCalledWith(
			{ active: undefined, key: undefined },
			{ page: 2, limit: 10, sortBy: 'key', sortOrder: 'desc', skip: 10 }
		)
		expect(result.data).toEqual(paginatedResult)
	})

	it('passes optional filters to the repository', async () => {
		permissionRepo.findMany.mockResolvedValue(paginatedResult)

		await new PermissionListUseCase(makeContainer()).run(
			makeJob({ active: false, key: 'user' })
		)

		expect(permissionRepo.findMany).toHaveBeenCalledWith(
			{ active: false, key: 'user' },
			expect.any(Object)
		)
	})
})
