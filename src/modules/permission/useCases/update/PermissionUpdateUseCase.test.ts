import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { Permission } from '../../entities/Permission'
import { PermissionUpdateJobInterface } from './PermissionUpdateJobInterface'
import { PermissionUpdateUseCase } from './PermissionUpdateUseCase'

describe('PermissionUpdateUseCase', () => {
	const permissionRepo = { update: vi.fn() }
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

	const makeJob = (data: Record<string, unknown>): PermissionUpdateJobInterface =>
		({
			getData: () => data,
			getAttempts: () => 1,
			logger
		}) as unknown as PermissionUpdateJobInterface

	const mockPermission: Permission = {
		id: 'perm-1',
		key: 'user.create',
		label: 'Create Users',
		description: null,
		scope: 'MODULE',
		config: {},
		active: true,
		moduleId: 'module-users',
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

	it('has the permission.update permission', () => {
		expect(PermissionUpdateUseCase.permission).toBe('permission.update')
	})

	it('updates the permission by id with the provided fields', async () => {
		const updated = { ...mockPermission, label: 'Create New Users', active: false }
		permissionRepo.update.mockResolvedValue(updated)

		const result = await new PermissionUpdateUseCase(makeContainer()).run(
			makeJob({ id: 'perm-1', label: 'Create New Users', active: false })
		)

		expect(permissionRepo.update).toHaveBeenCalledWith('perm-1', {
			key: undefined,
			label: 'Create New Users',
			description: undefined,
			scope: undefined,
			moduleId: undefined,
			active: false,
			config: undefined
		})
		expect(result.data).toEqual(updated)
		expect(result.metadata?.message).toBe('Permission updated successfully.')
	})

	it('never forwards deletedAt to the repository', async () => {
		permissionRepo.update.mockResolvedValue(mockPermission)

		await new PermissionUpdateUseCase(makeContainer()).run(
			makeJob({ id: 'perm-1', label: 'X', deletedAt: null })
		)

		expect(permissionRepo.update).toHaveBeenCalledWith(
			'perm-1',
			expect.not.objectContaining({ deletedAt: expect.anything() })
		)
	})
})
