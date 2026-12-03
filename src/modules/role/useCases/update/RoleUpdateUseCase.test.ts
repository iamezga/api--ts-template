import { BadRequestError, NotFoundError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { vi } from 'vitest'
import { RoleUpdateJobInterface } from './RoleUpdateJobInterface'
import { RoleUpdateUseCase } from './RoleUpdateUseCase'
import {
	createLoggerMock,
	createRepositoryManagerMock
} from '@/test-utils/mocks'
import { resetTestSingletons } from '@/test-utils/resetSingletons'

describe('RoleUpdateUseCase', () => {
	const roleRepo = { findById: vi.fn(), findByName: vi.fn(), update: vi.fn() }
	const logger = createLoggerMock()

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: createRepositoryManagerMock({ role: roleRepo })
		}) as unknown as DependencyContainer

	const makeJob = (data: Record<string, unknown>): RoleUpdateJobInterface =>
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
					permissions: { 'role.update': {} }
				}
			}),
			logger
		}) as unknown as RoleUpdateJobInterface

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
		resetTestSingletons()
		vi.clearAllMocks()
	})

	afterEach(() => {
		resetTestSingletons()
	})

	it('has the role.update permission', () => {
		expect(RoleUpdateUseCase.permission).toBe('role.update')
	})

	it('updates the role successfully', async () => {
		const updated = { ...mockRole, label: 'Super Admin' }
		roleRepo.findById.mockResolvedValue(mockRole)
		roleRepo.update.mockResolvedValue(updated)

		const result = await new RoleUpdateUseCase(makeContainer()).run(
			makeJob({ id: 'role-1', label: 'Super Admin' })
		)

		expect(roleRepo.findById).toHaveBeenCalledWith('role-1', 'org-1')
		expect(roleRepo.update).toHaveBeenCalledWith(
			'role-1',
			{ label: 'Super Admin' },
			'org-1'
		)
		expect(result.data).toEqual(updated)
	})

	it('throws NotFoundError when the role does not exist', async () => {
		roleRepo.findById.mockResolvedValue(null)

		await expect(
			new RoleUpdateUseCase(makeContainer()).run(makeJob({ id: 'missing' }))
		).rejects.toThrow(NotFoundError)
	})

	it('throws BadRequestError when the new name is already in use', async () => {
		roleRepo.findById.mockResolvedValue(mockRole)
		roleRepo.findByName.mockResolvedValue({
			...mockRole,
			id: 'other-role',
			name: 'viewer'
		})

		await expect(
			new RoleUpdateUseCase(makeContainer()).run(
				makeJob({ id: 'role-1', name: 'viewer' })
			)
		).rejects.toThrow(BadRequestError)
	})

	it('updates the name when the new one is not taken', async () => {
		const updated = { ...mockRole, name: 'editor' }
		roleRepo.findById.mockResolvedValue(mockRole)
		roleRepo.findByName.mockResolvedValue(null)
		roleRepo.update.mockResolvedValue(updated)

		const result = await new RoleUpdateUseCase(makeContainer()).run(
			makeJob({ id: 'role-1', name: 'editor' })
		)

		expect(roleRepo.findByName).toHaveBeenCalledWith('editor', 'org-1')
		expect(roleRepo.update).toHaveBeenCalledWith(
			'role-1',
			{ name: 'editor' },
			'org-1'
		)
		expect(result.data).toEqual(updated)
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'role.update': true } }
			})
		} as unknown as RoleUpdateJobInterface

		const result = await RoleUpdateUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'role.update' })
	})
})
