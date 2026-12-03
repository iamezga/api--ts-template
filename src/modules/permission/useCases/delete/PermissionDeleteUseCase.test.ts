import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { vi } from 'vitest'
import { PermissionDeleteJobInterface } from './PermissionDeleteJobInterface'
import { PermissionDeleteUseCase } from './PermissionDeleteUseCase'
import {
	createLoggerMock,
	createRepositoryManagerMock
} from '@/test-utils/mocks'
import { resetTestSingletons } from '@/test-utils/resetSingletons'

describe('PermissionDeleteUseCase', () => {
	const permissionRepo = { delete: vi.fn() }
	const logger = createLoggerMock()

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: createRepositoryManagerMock({
				permission: permissionRepo
			})
		}) as unknown as DependencyContainer

	const makeJob = (id = 'perm-1'): PermissionDeleteJobInterface =>
		({
			getData: () => ({ id }),
			getAttempts: () => 1,
			logger
		}) as unknown as PermissionDeleteJobInterface

	beforeEach(() => {
		resetTestSingletons()
		vi.clearAllMocks()
	})

	afterEach(() => {
		resetTestSingletons()
	})

	it('has the permission.delete permission', () => {
		expect(PermissionDeleteUseCase.permission).toBe('permission.delete')
	})

	it('deletes the permission by id', async () => {
		permissionRepo.delete.mockResolvedValue(true)

		const result = await new PermissionDeleteUseCase(makeContainer()).run(
			makeJob('perm-1')
		)

		expect(permissionRepo.delete).toHaveBeenCalledWith('perm-1')
		expect(result.data).toEqual({ deleted: true })
		expect(result.metadata?.message).toBe('Permission deleted successfully.')
	})

	it('returns deleted false when the repository reports no deletion', async () => {
		permissionRepo.delete.mockResolvedValue(false)

		const result = await new PermissionDeleteUseCase(makeContainer()).run(
			makeJob('missing')
		)

		expect(result.data).toEqual({ deleted: false })
	})
})
