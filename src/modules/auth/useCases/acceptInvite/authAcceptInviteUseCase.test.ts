import { vi } from 'vitest'
import { STABLE_USE_CASE_IDS } from '@/core/registry'
import { BadRequestError } from '@/errors'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import {
	createLoggerMock,
	createRepositoryManagerMock
} from '@/test-utils/mocks'
import { AuthAcceptInviteJobInterface } from './AuthAcceptInviteJobInterface'
import { AuthAcceptInviteUseCase } from './AuthAcceptInviteUseCase'

describe('AuthAcceptInviteUseCase', () => {
	const userRepo = {
		findById: vi.fn(),
		update: vi.fn()
	}
	const inviteTokenRepo = {
		verifyAndGetUserId: vi.fn(),
		deleteToken: vi.fn(),
		deleteAllUserTokens: vi.fn()
	}
	const sagaRepo = {
		create: vi.fn(),
		updateStepStatus: vi.fn(),
		updateInstanceStatus: vi.fn()
	}
	const jobService = {
		dispatchUseCase: vi.fn(),
		dispatchJobScript: vi.fn()
	}
	const transactionRunner = {
		withTransaction: vi.fn(async operation => operation({}))
	}
	const argon2 = { hash: vi.fn() }
	const logger = createLoggerMock()

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: createRepositoryManagerMock({
				user: userRepo,
				inviteToken: inviteTokenRepo,
				saga: sagaRepo
			}),
			services: { jobService, transactionRunner },
			libs: { argon2 },
			logger
		}) as unknown as DependencyContainer

	const makeJob = (): AuthAcceptInviteJobInterface =>
		({
			getData: () => ({
				token: 'a'.repeat(64),
				password: '@Password12@'
			}),
			getId: () => 'accept-invite-job',
			getAttempts: () => 0,
			logger
		}) as unknown as AuthAcceptInviteJobInterface

	beforeEach(() => {
		vi.clearAllMocks()
		sagaRepo.create.mockResolvedValue({ id: 'accept-saga' })
		sagaRepo.updateStepStatus.mockResolvedValue(undefined)
		sagaRepo.updateInstanceStatus.mockResolvedValue(undefined)
		jobService.dispatchUseCase.mockResolvedValue(undefined)
		jobService.dispatchJobScript.mockResolvedValue(undefined)
		inviteTokenRepo.deleteToken.mockResolvedValue(true)
		inviteTokenRepo.deleteAllUserTokens.mockResolvedValue(1)
		argon2.hash.mockResolvedValue('new-password-hash')
	})

	it('has no permission for public use', () => {
		expect(AuthAcceptInviteUseCase.permission).toBeUndefined()
	})

	it('returns empty permission validation data', async () => {
		await expect(
			AuthAcceptInviteUseCase.getPermissionValidationData(
				{} as AuthAcceptInviteJobInterface,
				makeContainer()
			)
		).resolves.toEqual({ data: {}, schema: {} })
	})

	it('activates the invited user and dispatches the active welcome email', async () => {
		inviteTokenRepo.verifyAndGetUserId.mockResolvedValue('user-1')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			email: 'invited@example.com',
			name: 'Invited',
			status: 'invited',
			deletedAt: null
		})
		userRepo.update.mockResolvedValue({
			id: 'user-1',
			status: 'active'
		})

		const result = await new AuthAcceptInviteUseCase(makeContainer()).run(
			makeJob()
		)

		expect(userRepo.update).toHaveBeenCalledWith(
			'user-1',
			{
				passwordHash: 'new-password-hash',
				status: 'active',
				emailVerifiedAt: expect.any(Date)
			},
			expect.any(Object)
		)
		expect(inviteTokenRepo.deleteToken).toHaveBeenCalledWith('a'.repeat(64))
		expect(inviteTokenRepo.deleteAllUserTokens).toHaveBeenCalledWith('user-1')
		expect(jobService.dispatchUseCase).toHaveBeenCalledWith(
			'emails',
			STABLE_USE_CASE_IDS.user.sendWelcomeEmail,
			expect.objectContaining({ getData: expect.any(Function) }),
			{ priority: 8, attempts: 5 }
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'accept-saga',
			'completed'
		)
		expect(result.data.message).toContain('account is now active')
	})

	it('rejects invalid or expired invite tokens', async () => {
		inviteTokenRepo.verifyAndGetUserId.mockResolvedValue(null)

		await expect(
			new AuthAcceptInviteUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
		expect(userRepo.findById).not.toHaveBeenCalled()
	})

	it('rejects users that are missing, deleted, or not invited', async () => {
		inviteTokenRepo.verifyAndGetUserId.mockResolvedValue('user-1')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			status: 'active',
			deletedAt: null
		})

		await expect(
			new AuthAcceptInviteUseCase(makeContainer()).run(makeJob())
		).rejects.toBeInstanceOf(BadRequestError)
		expect(argon2.hash).not.toHaveBeenCalled()
	})

	it('keeps acceptance successful and schedules recovery when token cleanup fails', async () => {
		inviteTokenRepo.verifyAndGetUserId.mockResolvedValue('user-1')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			email: 'invited@example.com',
			name: 'Invited',
			status: 'invited',
			deletedAt: null
		})
		inviteTokenRepo.deleteToken.mockRejectedValue(
			new Error('redis unavailable')
		)

		const result = await new AuthAcceptInviteUseCase(makeContainer()).run(
			makeJob()
		)

		expect(result.data.message).toContain('account is now active')
		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'accept-saga',
			'consumeInviteTokens',
			expect.objectContaining({
				status: 'failed',
				lastError: 'redis unavailable'
			})
		)
		expect(jobService.dispatchJobScript).toHaveBeenCalledWith(
			'maintenance',
			'SagaReconcileJob',
			expect.anything(),
			expect.objectContaining({ delayMs: 60_000 })
		)
	})

	it('keeps acceptance successful and schedules recovery when welcome dispatch fails', async () => {
		inviteTokenRepo.verifyAndGetUserId.mockResolvedValue('user-1')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			email: 'invited@example.com',
			name: 'Invited',
			status: 'invited',
			deletedAt: null
		})
		jobService.dispatchUseCase.mockRejectedValue(new Error('queue unavailable'))

		const result = await new AuthAcceptInviteUseCase(makeContainer()).run(
			makeJob()
		)

		expect(result.data.message).toContain('account is now active')
		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'accept-saga',
			'sendWelcomeEmail',
			expect.objectContaining({
				status: 'failed',
				lastError: 'queue unavailable'
			})
		)
		expect(jobService.dispatchJobScript).toHaveBeenCalled()
	})

	it('still resolves when recovery bookkeeping itself fails', async () => {
		inviteTokenRepo.verifyAndGetUserId.mockResolvedValue('user-1')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			email: 'invited@example.com',
			name: 'Invited',
			status: 'invited',
			deletedAt: null
		})
		inviteTokenRepo.deleteToken.mockRejectedValue(
			new Error('redis unavailable')
		)
		sagaRepo.updateStepStatus.mockRejectedValue(new Error('pg down'))
		jobService.dispatchJobScript.mockRejectedValue(new Error('queue down'))

		const result = await new AuthAcceptInviteUseCase(makeContainer()).run(
			makeJob()
		)

		expect(result.data.message).toContain('account is now active')
		expect(logger.error).toHaveBeenCalled()
	})

	it('uses a generic lastError when token cleanup rejects a non-Error', async () => {
		inviteTokenRepo.verifyAndGetUserId.mockResolvedValue('user-1')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			email: 'invited@example.com',
			name: 'Invited',
			status: 'invited',
			deletedAt: null
		})
		inviteTokenRepo.deleteToken.mockRejectedValue('redis gone')

		await new AuthAcceptInviteUseCase(makeContainer()).run(makeJob())

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'accept-saga',
			'consumeInviteTokens',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Invite acceptance step failed'
			})
		)
	})
})
