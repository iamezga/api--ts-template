import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { NotFoundError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { OrganizationGetJobInterface } from './OrganizationGetJobInterface'
import { OrganizationGetUseCase } from './OrganizationGetUseCase'

describe('OrganizationGetUseCase', () => {
	const orgRepo = { findById: vi.fn() }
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
					if (name === 'organization') return orgRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		}) as unknown as DependencyContainer

	const makeJob = (id = 'org-1') =>
		({
			getData: () => ({ id }),
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-1',
				membership: {
					id: 'membership-1',
					organization: { id: id, name: 'Org', timezone: 'UTC', scope: 'TENANT' },
					role: { id: 'role-1', name: 'admin', label: 'Admin', scope: 'TENANT' },
					permissions: { 'organization.get': {} }
				}
			}),
			logger
		}) as unknown as OrganizationGetJobInterface

	const mockOrg = {
		id: 'org-1',
		name: 'Test Org',
		slug: 'test-org',
		email: null,
		phone: null,
		address: null,
		timezone: 'UTC',
		scope: 'TENANT',
		config: {},
		createdAt: new Date('2026-01-01'),
		updatedAt: new Date('2026-01-01'),
		deletedAt: null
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

	it('has the organization.get permission', () => {
		expect(OrganizationGetUseCase.permission).toBe('organization.get')
	})

	it('returns the organization by id', async () => {
		orgRepo.findById.mockResolvedValue(mockOrg)
		const result = await new OrganizationGetUseCase(makeContainer()).run(makeJob('org-1'))

		expect(orgRepo.findById).toHaveBeenCalledWith('org-1')
		expect(result.data).toEqual(mockOrg)
	})

	it('throws NotFoundError when the organization does not exist', async () => {
		orgRepo.findById.mockResolvedValue(null)

		await expect(new OrganizationGetUseCase(makeContainer()).run(makeJob('missing'))).rejects
			.toThrow(NotFoundError)
		await expect(new OrganizationGetUseCase(makeContainer()).run(makeJob('missing'))).rejects
			.toMatchObject({ statusCode: 404 })
	})

	it('throws ForbiddenError when a TENANT user requests another org', async () => {
		const crossOrgJob = {
			getData: () => ({ id: 'other-org' }),
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-1',
				membership: {
					id: 'membership-1',
					organization: { id: 'org-1', name: 'Org', timezone: 'UTC', scope: 'TENANT' },
					role: { id: 'role-1', name: 'admin', label: 'Admin', scope: 'TENANT' },
					permissions: {}
				}
			}),
			logger
		} as unknown as OrganizationGetJobInterface

		await expect(new OrganizationGetUseCase(makeContainer()).run(crossOrgJob)).rejects
			.toMatchObject({ statusCode: 403 })
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'organization.get': true } }
			})
		} as unknown as OrganizationGetJobInterface

		const result = await OrganizationGetUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'organization.get' })
	})
})
