import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { NotFoundError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { PermissionGetJobInterface } from './PermissionGetJobInterface'
import { PermissionGetUseCase } from './PermissionGetUseCase'

describe('PermissionGetUseCase', () => {
	const permissionRepo = { findById: vi.fn() }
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

	const makeJob = (id = 'perm-1'): PermissionGetJobInterface =>
		({
			getData: () => ({ id }),
			getAttempts: () => 1,
			logger
		}) as unknown as PermissionGetJobInterface

	const mockPermission = {
		id: 'perm-1',
		key: 'user.create',
		label: 'Create Users',
		description: 'Allows creating new users.',
		scope: 'MODULE',
		config: {},
		active: true,
		moduleId: 'module-1',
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

	it('has the permission.get permission', () => {
		expect(PermissionGetUseCase.permission).toBe('permission.get')
	})

	it('returns the permission by id', async () => {
		permissionRepo.findById.mockResolvedValue(mockPermission)

		const result = await new PermissionGetUseCase(makeContainer()).run(makeJob('perm-1'))

		expect(permissionRepo.findById).toHaveBeenCalledWith('perm-1')
		expect(result.data).toEqual(mockPermission)
		expect(result.metadata?.attempts).toBe(1)
	})

	it('throws NotFoundError when the permission does not exist', async () => {
		permissionRepo.findById.mockResolvedValue(null)

		await expect(
			new PermissionGetUseCase(makeContainer()).run(makeJob('missing'))
		).rejects.toThrow(NotFoundError)
		await expect(
			new PermissionGetUseCase(makeContainer()).run(makeJob('missing'))
		).rejects.toMatchObject({ statusCode: 404 })
	})
})
