import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { NotFoundError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { vi } from 'vitest'
import { RoleGetJobInterface } from './RoleGetJobInterface'
import { RoleGetUseCase } from './RoleGetUseCase'
import { createLoggerMock } from '@/test-utils/mocks'

describe('RoleGetUseCase', () => {
	const roleRepo = { findById: vi.fn() }
	const logger = createLoggerMock()

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: {
				get: (name: string) => {
					if (name === 'role') return roleRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		}) as unknown as DependencyContainer

	const makeJob = (id = 'role-1') =>
		({
			getData: () => ({ id }),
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
					permissions: { 'role.get': {} }
				}
			}),
			logger
		}) as unknown as RoleGetJobInterface

	const mockRole = {
		id: 'role-1',
		organizationId: 'org-1',
		name: 'admin',
		label: 'Admin',
		description: null,
		active: true,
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

	it('has the role.get permission', () => {
		expect(RoleGetUseCase.permission).toBe('role.get')
	})

	it('returns the role scoped to the organization', async () => {
		roleRepo.findById.mockResolvedValue(mockRole)
		const result = await new RoleGetUseCase(makeContainer()).run(
			makeJob('role-1')
		)

		expect(roleRepo.findById).toHaveBeenCalledWith('role-1', 'org-1')
		expect(result.data).toEqual(mockRole)
	})

	it('throws NotFoundError when the role does not exist', async () => {
		roleRepo.findById.mockResolvedValue(null)

		await expect(
			new RoleGetUseCase(makeContainer()).run(makeJob('missing'))
		).rejects.toThrow(NotFoundError)
		await expect(
			new RoleGetUseCase(makeContainer()).run(makeJob('missing'))
		).rejects.toMatchObject({ statusCode: 404 })
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'role.get': true } }
			})
		} as unknown as RoleGetJobInterface

		const result = await RoleGetUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'role.get' })
	})
})
