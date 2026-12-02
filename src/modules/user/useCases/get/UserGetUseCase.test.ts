import { resetContainer } from '../../../../core/dependencyContainer'
import { resetRepositoryManager } from '../../../../core/repositoryManager'
import { NotFoundError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { Logger } from 'pino'
import { vi } from 'vitest'
import { UserGetJobInterface } from './UserGetJobInterface'
import { UserGetUseCase } from './UserGetUseCase'

describe('UserGetUseCase', () => {
	const userRepo = { findById: vi.fn() }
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

	const makeJob = (id = 'user-2') =>
		({
			getData: () => ({ id }),
			getAttempts: () => 1,
			getUser: () => ({
				id: 'user-1',
				membership: {
					id: 'membership-1',
					organization: { id: 'org-1', name: 'Org', timezone: 'UTC', scope: 'TENANT' },
					role: { id: 'role-1', name: 'admin', label: 'Admin', scope: 'TENANT' },
					permissions: { 'user.get': {} }
				}
			}),
			logger
		}) as unknown as UserGetJobInterface

	const mockUser = {
		id: 'user-2',
		name: 'Test',
		surname: 'User',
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

	it('has the user.get permission', () => {
		expect(UserGetUseCase.permission).toBe('user.get')
	})

	it('gets a user by id', async () => {
		userRepo.findById.mockResolvedValue(mockUser)
		const result = await new UserGetUseCase(makeContainer()).run(makeJob())

		expect(userRepo.findById).toHaveBeenCalledWith('user-2')
		expect(result.data).toEqual(mockUser)
	})

	it('throws NotFoundError when the user does not exist', async () => {
		userRepo.findById.mockResolvedValue(null)

		await expect(new UserGetUseCase(makeContainer()).run(makeJob('missing'))).rejects
			.toMatchObject({ statusCode: 404 })
		await expect(new UserGetUseCase(makeContainer()).run(makeJob('missing'))).rejects
			.toThrow(NotFoundError)
	})

	it('should provide permission validation data', async () => {
		const job = {
			getUser: () => ({
				id: 'user-123',
				membership: { permissions: { 'user.get': true } }
			})
		} as unknown as UserGetJobInterface

		const result = await UserGetUseCase.getPermissionValidationData(
			job,
			{} as unknown as DependencyContainer
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'user.get' })
	})
})
