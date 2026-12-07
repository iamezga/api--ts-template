import { Job } from '@/lib/Job'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import {
	createLoggerMock,
	createRepositoryManagerMock
} from '@/test-utils/mocks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UserInviteJobInterface } from './UserInviteJobInterface'
import { UserInviteUseCase } from './UserInviteUseCase'

describe('UserInviteUseCase', () => {
	const logger = createLoggerMock()
	const userRepo = {
		findByEmail: vi.fn(),
		create: vi.fn(),
		hardDelete: vi.fn()
	}
	const inviteTokenRepo = {
		createToken: vi.fn()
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

	const makeContainer = () =>
		({
			logger,
			repositoryManager: createRepositoryManagerMock({
				user: userRepo,
				inviteToken: inviteTokenRepo,
				saga: sagaRepo
			}),
			services: {
				jobService,
				transactionRunner
			},
			libs: {
				argon2: {
					hash: vi.fn(async () => 'sentinel-hash')
				}
			}
		}) as unknown as DependencyContainer

	const makeJob = (container: DependencyContainer) => {
		const job = new Job({
			id: 'invite-job',
			attempts: 1,
			logger: container.logger
		})
		job.setData({
			email: 'invitee@example.com',
			name: 'Ada',
			surname: 'Lovelace'
		})
		return job
	}

	beforeEach(() => {
		userRepo.findByEmail.mockResolvedValue(null)
		userRepo.create.mockResolvedValue({
			id: 'user-1',
			email: 'invitee@example.com',
			name: 'Ada',
			status: 'invited',
			deletedAt: null
		})
		userRepo.hardDelete.mockResolvedValue(true)
		inviteTokenRepo.createToken.mockResolvedValue('invite-token')
		sagaRepo.create.mockResolvedValue({ id: 'saga-1' })
		sagaRepo.updateStepStatus.mockResolvedValue(undefined)
		sagaRepo.updateInstanceStatus.mockResolvedValue(undefined)
		jobService.dispatchUseCase.mockResolvedValue(undefined)
		jobService.dispatchJobScript.mockResolvedValue(undefined)
	})

	afterEach(() => {
		vi.clearAllMocks()
	})

	it('creates an invited user, token and completed saga', async () => {
		const container = makeContainer()
		const useCase = new UserInviteUseCase(container)

		const result = await useCase.run(
			makeJob(container) as unknown as UserInviteJobInterface
		)

		expect(result.data.status).toBe('invited')
		expect(userRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				email: 'invitee@example.com',
				name: 'Ada',
				passwordHash: 'sentinel-hash',
				status: 'invited',
				emailVerifiedAt: null
			}),
			expect.anything()
		)
		expect(sagaRepo.create).toHaveBeenCalledWith(
			expect.objectContaining({
				type: 'user.invite.v1',
				status: 'pending',
				context: { userId: 'user-1', email: 'invitee@example.com' }
			}),
			expect.anything()
		)
		expect(inviteTokenRepo.createToken).toHaveBeenCalledWith('user-1', 604800)
		expect(jobService.dispatchUseCase).toHaveBeenCalledWith(
			'emails',
			'user.email.invite',
			expect.any(Job),
			{ priority: 8, attempts: 5 }
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
	})

	it('rejects an email already used', async () => {
		userRepo.findByEmail.mockResolvedValue({ id: 'existing-user' })
		const container = makeContainer()
		const useCase = new UserInviteUseCase(container)

		await expect(
			useCase.run(makeJob(container) as unknown as UserInviteJobInterface)
		).rejects.toMatchObject({ statusCode: 400 })
		expect(userRepo.create).not.toHaveBeenCalled()
	})

	it('hard-deletes the user when invite-token creation fails', async () => {
		inviteTokenRepo.createToken.mockRejectedValue(
			new Error('Redis unavailable')
		)
		const container = makeContainer()
		const useCase = new UserInviteUseCase(container)

		await expect(
			useCase.run(makeJob(container) as unknown as UserInviteJobInterface)
		).rejects.toThrow('Redis unavailable')

		expect(userRepo.hardDelete).toHaveBeenCalledWith(
			'user-1',
			expect.anything()
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'compensated'
		)
		expect(jobService.dispatchJobScript).toHaveBeenCalled()
	})

	it('keeps the saga compensating when hard-delete fails', async () => {
		inviteTokenRepo.createToken.mockRejectedValue('token failure')
		userRepo.hardDelete.mockRejectedValue(new Error('Delete failed'))
		const container = makeContainer()
		const useCase = new UserInviteUseCase(container)

		await expect(
			useCase.run(makeJob(container) as unknown as UserInviteJobInterface)
		).rejects.toBe('token failure')

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createUser',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Delete failed'
			})
		)
	})

	it('marks invite-email dispatch failures for reconciliation', async () => {
		jobService.dispatchUseCase.mockRejectedValue(new Error('Queue unavailable'))
		const container = makeContainer()
		const useCase = new UserInviteUseCase(container)

		const result = await useCase.run(
			makeJob(container) as unknown as UserInviteJobInterface
		)

		expect(result.metadata?.message).toContain('invitation')
		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'dispatchInviteEmail',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Queue unavailable'
			})
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'in-progress'
		)
	})
})
