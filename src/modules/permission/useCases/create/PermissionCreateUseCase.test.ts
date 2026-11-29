import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { Permission } from '../../entities/Permission'
import { PermissionCreateJobInterface } from './PermissionCreateJobInterface'
import { PermissionCreateUseCase } from './PermissionCreateUseCase'

describe('PermissionCreateUseCase', () => {
	const permissionRepo = { create: vi.fn() }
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

	const makeJob = (data: Record<string, unknown>): PermissionCreateJobInterface =>
		({
			getData: () => data,
			getAttempts: () => 1,
			logger
		}) as unknown as PermissionCreateJobInterface

	const mockPermission: Permission = {
		id: 'perm-1',
		key: 'audit.list',
		label: 'List Audit Entries',
		description: 'Allows listing audit log entries.',
		scope: 'MODULE',
		config: {},
		active: true,
		moduleId: 'module-audit',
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

	it('has the permission.create permission', () => {
		expect(PermissionCreateUseCase.permission).toBe('permission.create')
	})

	it('creates a permission with the provided fields', async () => {
		permissionRepo.create.mockResolvedValue(mockPermission)

		const result = await new PermissionCreateUseCase(makeContainer()).run(
			makeJob({
				key: 'audit.list',
				label: 'List Audit Entries',
				description: 'Allows listing audit log entries.',
				scope: 'MODULE',
				moduleId: 'module-audit',
				active: true,
				config: { maxSessionTime: 3600 }
			})
		)

		expect(permissionRepo.create).toHaveBeenCalledWith({
			key: 'audit.list',
			label: 'List Audit Entries',
			description: 'Allows listing audit log entries.',
			scope: 'MODULE',
			moduleId: 'module-audit',
			active: true,
			config: { maxSessionTime: 3600 }
		})
		expect(result.data).toEqual(mockPermission)
		expect(result.metadata?.message).toBe('Permission created successfully.')
	})

	it('only forwards allowed fields to the repository', async () => {
		permissionRepo.create.mockResolvedValue(mockPermission)

		await new PermissionCreateUseCase(makeContainer()).run(
			makeJob({ key: 'x', label: 'X', id: 'spoofed', deletedAt: 'ignored' })
		)

		expect(permissionRepo.create).toHaveBeenCalledWith(
			expect.not.objectContaining({ id: expect.anything(), deletedAt: expect.anything() })
		)
	})
})
