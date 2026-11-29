import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { PermissionDeleteJobInterface } from './PermissionDeleteJobInterface'
import { PermissionDeleteUseCase } from './PermissionDeleteUseCase'

describe('PermissionDeleteUseCase', () => {
	const permissionRepo = { delete: vi.fn() }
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

	const makeJob = (id = 'perm-1'): PermissionDeleteJobInterface =>
		({
			getData: () => ({ id }),
			getAttempts: () => 1,
			logger
		}) as unknown as PermissionDeleteJobInterface

	beforeEach(() => {
		resetContainer()
		resetRepositoryManager()
		vi.clearAllMocks()
	})

	afterEach(() => {
		resetContainer()
		resetRepositoryManager()
	})

	it('has the permission.delete permission', () => {
		expect(PermissionDeleteUseCase.permission).toBe('permission.delete')
	})

	it('deletes the permission by id', async () => {
		permissionRepo.delete.mockResolvedValue(true)

		const result = await new PermissionDeleteUseCase(makeContainer()).run(makeJob('perm-1'))

		expect(permissionRepo.delete).toHaveBeenCalledWith('perm-1')
		expect(result.data).toEqual({ deleted: true })
		expect(result.metadata?.message).toBe('Permission deleted successfully.')
	})

	it('returns deleted false when the repository reports no deletion', async () => {
		permissionRepo.delete.mockResolvedValue(false)

		const result = await new PermissionDeleteUseCase(makeContainer()).run(makeJob('missing'))

		expect(result.data).toEqual({ deleted: false })
	})
})
