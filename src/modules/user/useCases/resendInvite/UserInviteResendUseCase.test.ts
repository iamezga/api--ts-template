import { BadRequestError, NotFoundError } from '@/errors'
import { createLoggerMock } from '@/test-utils/mocks'
import { resetTestSingletons } from '@/test-utils/resetSingletons'
import { vi } from 'vitest'
import { UserInviteResendJobInterface } from './UserInviteResendJobInterface'
import { UserInviteResendUseCase } from './UserInviteResendUseCase'

describe('UserInviteResendUseCase', () => {
	const userRepo = { findById: vi.fn() }
	const inviteTokenRepo = {
		deleteAllUserTokens: vi.fn(),
		createToken: vi.fn()
	}
	const dispatchUseCase = vi.fn()
	const logger = createLoggerMock()

	const makeContainer = () =>
		({
			logger,
			repositoryManager: {
				get: vi.fn((key: string) =>
					key === 'user' ? userRepo : inviteTokenRepo
				)
			},
			services: { jobService: { dispatchUseCase } }
		}) as never

	const makeJob = (id = 'user-1'): UserInviteResendJobInterface =>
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
		}) as unknown as UserInviteResendJobInterface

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
		expect(UserInviteResendUseCase.permission).toBe('user.invite')
	})

	it('rotates the token and resends the invite email', async () => {
		userRepo.findById.mockResolvedValue(invitedUser)
		inviteTokenRepo.deleteAllUserTokens.mockResolvedValue(2)
		inviteTokenRepo.createToken.mockResolvedValue('new-token')

		const result = await new UserInviteResendUseCase(makeContainer()).run(
			makeJob()
		)

		expect(inviteTokenRepo.deleteAllUserTokens).toHaveBeenCalledWith('user-1')
		expect(inviteTokenRepo.createToken).toHaveBeenCalledWith('user-1', 604_800)
		expect(dispatchUseCase).toHaveBeenCalledWith(
			'emails',
			'user.email.invite',
			expect.objectContaining({
				getData: expect.any(Function)
			}),
			{ priority: 8, attempts: 5 }
		)
		expect(result.data).toEqual({ resent: true })
	})

	it('throws NotFoundError when the user does not exist', async () => {
		userRepo.findById.mockResolvedValue(null)

		await expect(
			new UserInviteResendUseCase(makeContainer()).run(makeJob('missing'))
		).rejects.toBeInstanceOf(NotFoundError)
	})

	it('rejects users that do not have an active invitation', async () => {
		userRepo.findById.mockResolvedValue({
			...invitedUser,
			status: 'active'
		})

		await expect(
			new UserInviteResendUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
	})

	it('provides permission validation data', async () => {
		const result = await UserInviteResendUseCase.getPermissionValidationData(
			makeJob(),
			makeContainer()
		)

		expect(result.schema).toHaveProperty('permission')
		expect(result.data).toEqual({ permission: 'user.invite' })
	})
})
