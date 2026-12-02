import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { NotFoundError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { UserDeleteJobInterface } from './UserDeleteJobInterface'
import { UserDeleteUseCase } from './UserDeleteUseCase'

describe('UserDeleteUseCase', () => {
	const userRepo = { findById: vi.fn(), delete: vi.fn() }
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
					if (name === 'user') return userRepo
					throw new Error(`Repository '${name}' not mocked`)
				}
			}
		}) as unknown as DependencyContainer

	const makeJob = (id = 'user-2'): UserDeleteJobInterface =>
		({
			getData: () => ({ id }),
			getAttempts: () => 1,
			getUser: () => ({
				id: 'actor-1',
				membership: {
					id: 'membership-1',
					organization: { id: 'org-1', name: 'Org', timezone: 'UTC', scope: 'TENANT' },
					role: { id: 'role-1', name: 'admin', label: 'Admin', scope: 'TENANT' },
					permissions: { 'user.delete': {} }
				}
			}),
			logger
		}) as unknown as UserDeleteJobInterface

	const existingUser = {
		id: 'user-2',
		name: 'Test',
		surname: null,
		email: 'test@example.com',
		status: 'active',
		lastLogin: null,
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

	it('has the user.delete permission', () => {
		expect(UserDeleteUseCase.permission).toBe('user.delete')
	})

	it('soft-deletes a user successfully', async () => {
		userRepo.findById.mockResolvedValue(existingUser)
		userRepo.delete.mockResolvedValue(true)

		const result = await new UserDeleteUseCase(makeContainer()).run(makeJob())

		expect(userRepo.delete).toHaveBeenCalledWith('user-2')
		expect(result.data).toEqual({ deleted: true })
	})

	it('throws NotFoundError when the user does not exist', async () => {
		userRepo.findById.mockResolvedValue(null)

		await expect(
			new UserDeleteUseCase(makeContainer()).run(makeJob('missing'))
		).rejects.toBeInstanceOf(NotFoundError)
		expect(userRepo.delete).not.toHaveBeenCalled()
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'user.delete': true } }
			})
		} as unknown as UserDeleteJobInterface

		const result = await UserDeleteUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'user.delete' })
	})
})
