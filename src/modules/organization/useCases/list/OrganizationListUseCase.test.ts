import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { vi } from 'vitest'
import { OrganizationListJobInterface } from './OrganizationListJobInterface'
import { OrganizationListUseCase } from './OrganizationListUseCase'
import { createLoggerMock } from '@/test-utils/mocks'

describe('OrganizationListUseCase', () => {
	const orgRepo = { findMany: vi.fn() }
	const logger = createLoggerMock()

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: {
				get: (name: string) => {
					if (name === 'organization') return orgRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		}) as unknown as DependencyContainer

	const makeJob = (
		data: Record<string, unknown>,
		roleScope: 'TENANT' | 'SYSTEM' = 'TENANT'
	): OrganizationListJobInterface =>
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
						scope: roleScope
					},
					permissions: { 'organization.list': {} }
				}
			}),
			logger
		}) as unknown as OrganizationListJobInterface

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

	it('has the organization.list permission', () => {
		expect(OrganizationListUseCase.permission).toBe('organization.list')
	})

	it('restricts TENANT users to their own organization', async () => {
		orgRepo.findMany.mockResolvedValue(paginatedResult)

		await new OrganizationListUseCase(makeContainer()).run(
			makeJob({ page: 1, limit: 10 })
		)

		expect(orgRepo.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ organizationId: 'org-1' }),
			expect.any(Object)
		)
	})

	it('allows SYSTEM users to list all organizations without org filter', async () => {
		orgRepo.findMany.mockResolvedValue(paginatedResult)

		await new OrganizationListUseCase(makeContainer()).run(
			makeJob({ page: 1, limit: 10 }, 'SYSTEM')
		)

		expect(orgRepo.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ organizationId: undefined }),
			expect.any(Object)
		)
	})

	it('passes scope filter to SYSTEM users only', async () => {
		orgRepo.findMany.mockResolvedValue(paginatedResult)

		await new OrganizationListUseCase(makeContainer()).run(
			makeJob({ scope: 'TENANT' }, 'SYSTEM')
		)

		expect(orgRepo.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ scope: 'TENANT' }),
			expect.any(Object)
		)
	})

	it('returns a typed paginated response', async () => {
		orgRepo.findMany.mockResolvedValue(paginatedResult)

		const result = await new OrganizationListUseCase(makeContainer()).run(
			makeJob({})
		)

		expect(result.data).toEqual(paginatedResult)
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'organization.list': true } }
			})
		} as unknown as OrganizationListJobInterface

		const result = await OrganizationListUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'organization.list' })
	})
})
