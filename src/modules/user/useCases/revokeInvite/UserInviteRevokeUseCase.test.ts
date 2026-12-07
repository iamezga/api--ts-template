import { BadRequestError, NotFoundError } from '@/errors'
import { createLoggerMock } from '@/test-utils/mocks'
import { resetTestSingletons } from '@/test-utils/resetSingletons'
import { vi } from 'vitest'
import { UserInviteRevokeJobInterface } from './UserInviteRevokeJobInterface'
import { UserInviteRevokeUseCase } from './UserInviteRevokeUseCase'

describe('UserInviteRevokeUseCase', () => {
	const userRepo = { findById: vi.fn(), delete: vi.fn() }
	const inviteTokenRepo = { deleteAllUserTokens: vi.fn() }
	const logger = createLoggerMock()

	const makeContainer = () =>
		({
			logger,
			repositoryManager: {
				get: vi.fn((key: string) =>
					key === 'user' ? userRepo : inviteTokenRepo
				)
			}
		}) as never

	const makeJob = (id = 'user-1'): UserInviteRevokeJobInterface =>
		({
			getId: () => 'request-1',
			getAttempts: () => 1,
			getData: () => ({ id }),
			getUser: () => ({
				id: 'actor-1',
				membership: {
					organization: { id: 'org-1' },
					role: { scope: 'TENANT' }
				}
			}),
			logger
		}) as unknown as UserInviteRevokeJobInterface

	const invitedUser = {
		id: 'user-1',
		name: 'Ada',
		surname: null,
		email: 'ada@example.com',
		status: 'invited',
		lastLogin: null,
		config: {},
		createdAt: new Date(),
		updatedAt: new Date(),
		deletedAt: null
	}

	beforeEach(() => {
		resetTestSingletons()
		vi.clearAllMocks()
	})

	afterEach(() => resetTestSingletons())

	it('has the user.invite permission', () => {
		expect(UserInviteRevokeUseCase.permission).toBe('user.invite')
	})

	it('soft-deletes the invited user and deletes invite tokens', async () => {
		userRepo.findById.mockResolvedValue(invitedUser)
		userRepo.delete.mockResolvedValue(true)
		inviteTokenRepo.deleteAllUserTokens.mockResolvedValue(2)

		const result = await new UserInviteRevokeUseCase(makeContainer()).run(
			makeJob()
		)

		expect(userRepo.delete).toHaveBeenCalledWith('user-1')
		expect(inviteTokenRepo.deleteAllUserTokens).toHaveBeenCalledWith('user-1')
		expect(result.data).toEqual({ revoked: true })
	})

	it('succeeds when Redis token cleanup fails', async () => {
		userRepo.findById.mockResolvedValue(invitedUser)
		userRepo.delete.mockResolvedValue(true)
		inviteTokenRepo.deleteAllUserTokens.mockRejectedValue(
			new Error('Redis down')
		)

		const result = await new UserInviteRevokeUseCase(makeContainer()).run(
			makeJob()
		)

		expect(result.data).toEqual({ revoked: true })
	})

	it('does not clean tokens when the soft delete is not successful', async () => {
		userRepo.findById.mockResolvedValue(invitedUser)
		userRepo.delete.mockResolvedValue(false)

		const result = await new UserInviteRevokeUseCase(makeContainer()).run(
			makeJob()
		)

		expect(inviteTokenRepo.deleteAllUserTokens).not.toHaveBeenCalled()
		expect(result.data).toEqual({ revoked: false })
	})

	it('throws NotFoundError when the user does not exist', async () => {
		userRepo.findById.mockResolvedValue(null)

		await expect(
			new UserInviteRevokeUseCase(makeContainer()).run(makeJob('missing'))
		).rejects.toBeInstanceOf(NotFoundError)
	})

	it('rejects users that do not have an active invitation', async () => {
		userRepo.findById.mockResolvedValue({
			...invitedUser,
			status: 'active'
		})

		await expect(
			new UserInviteRevokeUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('provides permission validation data', async () => {
		const result = await UserInviteRevokeUseCase.getPermissionValidationData(
			makeJob(),
			makeContainer()
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'user.invite' })
	})
})
