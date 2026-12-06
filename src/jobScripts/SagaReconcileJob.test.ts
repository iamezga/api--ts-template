import { vi } from 'vitest'
import { SagaReconcileJob } from './SagaReconcileJob'
import { SagaInstance } from '@/modules/saga/entities/Saga'
import { createLoggerMock } from '@/test-utils/mocks'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { JobScriptContext } from '@/types/jobScript/JobScriptInterface'

const makeSaga = (overrides: Partial<SagaInstance> = {}): SagaInstance => ({
	id: 'saga-1',
	type: 'auth.signup.v1',
	status: 'pending',
	context: { userId: 'user-1', email: 'user@example.com' },
	createdAt: new Date('2026-12-06T12:00:00Z'),
	updatedAt: new Date('2026-12-06T12:00:00Z'),
	steps: [
		{
			id: 'step-1',
			sagaId: 'saga-1',
			name: 'createUser',
			status: 'completed',
			payload: { userId: 'user-1' },
			attempts: 0,
			lastError: null,
			compensation: { type: 'hardDeleteUser', userId: 'user-1' },
			createdAt: new Date('2026-12-06T12:00:00Z'),
			updatedAt: new Date('2026-12-06T12:00:00Z')
		},
		{
			id: 'step-2',
			sagaId: 'saga-1',
			name: 'createVerificationToken',
			status: 'pending',
			payload: { userId: 'user-1' },
			attempts: 0,
			lastError: null,
			compensation: null,
			createdAt: new Date('2026-12-06T12:00:00Z'),
			updatedAt: new Date('2026-12-06T12:00:00Z')
		},
		{
			id: 'step-3',
			sagaId: 'saga-1',
			name: 'dispatchWelcomeEmail',
			status: 'pending',
			payload: { userId: 'user-1' },
			attempts: 0,
			lastError: null,
			compensation: null,
			createdAt: new Date('2026-12-06T12:00:00Z'),
			updatedAt: new Date('2026-12-06T12:00:00Z')
		}
	],
	...overrides
})

describe('SagaReconcileJob', () => {
	let sagaRepo: {
		findStale: ReturnType<typeof vi.fn>
		updateStepStatus: ReturnType<typeof vi.fn>
		updateInstanceStatus: ReturnType<typeof vi.fn>
	}
	let tokenRepo: {
		verifyAndGetUserId: ReturnType<typeof vi.fn>
		createToken: ReturnType<typeof vi.fn>
	}
	let userRepo: {
		findById: ReturnType<typeof vi.fn>
		hardDelete: ReturnType<typeof vi.fn>
	}
	let jobService: {
		dispatchUseCase: ReturnType<typeof vi.fn>
		dispatchJobScript: ReturnType<typeof vi.fn>
	}
	let auditService: { record: ReturnType<typeof vi.fn> }
	let transactionRunner: { withTransaction: ReturnType<typeof vi.fn> }
	let context: JobScriptContext

	beforeEach(() => {
		vi.clearAllMocks()
		sagaRepo = {
			findStale: vi.fn(),
			updateStepStatus: vi.fn(),
			updateInstanceStatus: vi.fn()
		}
		tokenRepo = {
			verifyAndGetUserId: vi.fn(),
			createToken: vi.fn()
		}
		userRepo = {
			findById: vi.fn(),
			hardDelete: vi.fn()
		}
		jobService = {
			dispatchUseCase: vi.fn(),
			dispatchJobScript: vi.fn()
		}
		auditService = { record: vi.fn() }
		transactionRunner = {
			withTransaction: vi.fn(async callback => callback({}))
		}
		const container = {
			repositoryManager: {
				get: vi.fn((key: string) => {
					if (key === 'saga') return sagaRepo
					if (key === 'signUpVerificationToken') return tokenRepo
					if (key === 'user') return userRepo
					throw new Error(`Unexpected repository: ${key}`)
				})
			},
			services: {
				jobService,
				auditService,
				transactionRunner
			}
		} as unknown as DependencyContainer
		context = {
			container,
			logger: createLoggerMock() as unknown as JobScriptContext['logger'],
			jobId: 'reconcile-1'
		}
	})

	it('scans stale sagas with the maintenance grace period', async () => {
		sagaRepo.findStale.mockResolvedValue([])

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.findStale).toHaveBeenCalledWith({
			statuses: ['pending', 'in-progress', 'compensating'],
			olderThanMs: 60_000,
			limit: 50
		})
		expect(result).toEqual({ processed: 0, unresolved: 0 })
	})

	it('resumes token and welcome-email steps for a stale signup saga', async () => {
		const saga = makeSaga()
		saga.steps[1].payload = { userId: 'user-1', token: 'token-1' }
		saga.steps[1].status = 'pending'
		tokenRepo.verifyAndGetUserId.mockResolvedValue('user-1')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})
		sagaRepo.findStale.mockResolvedValue([saga])

		await new SagaReconcileJob().run({}, context)

		expect(tokenRepo.verifyAndGetUserId).toHaveBeenCalledWith('token-1')
		expect(jobService.dispatchUseCase).toHaveBeenCalledWith(
			'emails',
			'user.email.welcome',
			expect.any(Object)
		)
		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'dispatchWelcomeEmail',
			expect.objectContaining({ status: 'completed' })
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
	})

	it('creates a missing token and completes the forward flow', async () => {
		sagaRepo.findStale.mockResolvedValue([makeSaga()])
		tokenRepo.verifyAndGetUserId.mockResolvedValue(null)
		tokenRepo.createToken.mockResolvedValue('token-new')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})

		await new SagaReconcileJob().run({}, context)

		expect(tokenRepo.createToken).toHaveBeenCalledWith('user-1')
		expect(jobService.dispatchUseCase).toHaveBeenCalled()
	})

	it('compensates a stale compensating saga and marks it compensated', async () => {
		const saga = makeSaga({
			status: 'compensating',
			steps: [
				{
					id: 'step-1',
					sagaId: 'saga-1',
					name: 'createUser',
					status: 'failed',
					payload: { userId: 'user-1' },
					attempts: 1,
					lastError: 'delete failed',
					compensation: { type: 'hardDeleteUser', userId: 'user-1' },
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				}
			]
		})
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.hardDelete.mockResolvedValue(false)

		await new SagaReconcileJob().run({}, context)

		expect(transactionRunner.withTransaction).toHaveBeenCalled()
		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createUser',
			expect.objectContaining({ status: 'compensated', attempts: 2 })
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'compensated'
		)
	})

	it('dead-letters compensation after the maximum attempts', async () => {
		const saga = makeSaga({
			status: 'compensating',
			steps: [
				{
					id: 'step-1',
					sagaId: 'saga-1',
					name: 'createUser',
					status: 'failed',
					payload: { userId: 'user-1' },
					attempts: 4,
					lastError: 'delete failed',
					compensation: { type: 'hardDeleteUser', userId: 'user-1' },
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				}
			]
		})
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.hardDelete.mockRejectedValue(new Error('postgres unavailable'))

		await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({ sagaType: 'auth.signup.v1' }),
			{ actorType: 'system' },
			expect.objectContaining({ severity: 'critical' })
		)
	})

	it('self-redispatches unresolved forward work with backoff', async () => {
		sagaRepo.findStale.mockResolvedValue([makeSaga()])
		tokenRepo.createToken.mockResolvedValue('token-new')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})
		jobService.dispatchUseCase.mockRejectedValue(new Error('queue unavailable'))

		await new SagaReconcileJob().run({}, context)

		expect(jobService.dispatchJobScript).toHaveBeenCalledWith(
			'maintenance',
			'SagaReconcileJob',
			expect.any(Object),
			expect.objectContaining({
				delayMs: 60_000,
				attempts: 5,
				backoff: { type: 'exponential', delayMs: 60_000 }
			})
		)
	})

	it('honors custom stale window and limit from the payload', async () => {
		sagaRepo.findStale.mockResolvedValue([])

		await new SagaReconcileJob().run({ olderThanMs: 5_000, limit: 10 }, context)

		expect(sagaRepo.findStale).toHaveBeenCalledWith({
			statuses: ['pending', 'in-progress', 'compensating'],
			olderThanMs: 5_000,
			limit: 10
		})
	})

	it('dead-letters a saga missing userId in its context', async () => {
		const saga = makeSaga({ context: {} })
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({ error: 'Missing userId in saga context' }),
			{ actorType: 'system' },
			expect.objectContaining({ severity: 'critical' })
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('marks token-step failure and compensates when token creation throws', async () => {
		const saga = makeSaga({ status: 'in-progress' })
		sagaRepo.findStale.mockResolvedValue([saga])
		tokenRepo.createToken.mockRejectedValue('redis down')
		userRepo.hardDelete.mockResolvedValue(false)

		await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createVerificationToken',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Verification token creation failed',
				attempts: 1
			})
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'compensating'
		)
		expect(userRepo.hardDelete).toHaveBeenCalledWith('user-1', {})
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'compensated'
		)
	})

	it('dead-letters the welcome-email step after max attempts', async () => {
		const saga = makeSaga({ status: 'in-progress' })
		saga.steps[1].status = 'completed'
		saga.steps[1].payload = { userId: 'user-1', token: 'token-1' }
		saga.steps[2].attempts = 4
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})
		jobService.dispatchUseCase.mockRejectedValue(new Error('smtp down'))

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'dispatchWelcomeEmail',
			expect.objectContaining({
				status: 'failed',
				lastError: 'smtp down',
				attempts: 5
			})
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('reuses the stored token when the token step is already completed', async () => {
		const saga = makeSaga({ status: 'in-progress' })
		saga.steps[1].status = 'completed'
		saga.steps[1].payload = { userId: 'user-1', token: 'stored-token' }
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})

		await new SagaReconcileJob().run({}, context)

		expect(tokenRepo.verifyAndGetUserId).not.toHaveBeenCalled()
		expect(tokenRepo.createToken).not.toHaveBeenCalled()
		const welcomeJob = jobService.dispatchUseCase.mock.calls[0][2]
		expect(welcomeJob.getData()).toMatchObject({ token: 'stored-token' })
	})

	it('completes a saga whose steps are already done', async () => {
		const saga = makeSaga({ status: 'in-progress' })
		saga.steps[1].status = 'completed'
		saga.steps[1].payload = { userId: 'user-1', token: 'token-1' }
		saga.steps[2].status = 'completed'
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('marks a compensating saga compensated when nothing is compensatable', async () => {
		const saga = makeSaga({
			status: 'compensating',
			steps: [
				{
					id: 'step-1',
					sagaId: 'saga-1',
					name: 'createUser',
					status: 'compensated',
					payload: { userId: 'user-1' },
					attempts: 1,
					lastError: null,
					compensation: { type: 'hardDeleteUser', userId: 'user-1' },
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				}
			]
		})
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(userRepo.hardDelete).not.toHaveBeenCalled()
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'compensated'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('dead-letters compensation when the compensation payload lacks userId', async () => {
		const saga = makeSaga({
			status: 'compensating',
			steps: [
				{
					id: 'step-1',
					sagaId: 'saga-1',
					name: 'createUser',
					status: 'failed',
					payload: { userId: 'user-1' },
					attempts: 0,
					lastError: 'delete failed',
					compensation: { type: 'hardDeleteUser' },
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				}
			]
		})
		sagaRepo.findStale.mockResolvedValue([saga])

		await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({ error: 'Missing compensation userId' }),
			{ actorType: 'system' },
			expect.anything()
		)
	})

	it('fails the welcome step when no verification token exists anywhere', async () => {
		const saga = makeSaga({ status: 'in-progress' })
		saga.steps[1].status = 'completed'
		saga.steps[1].payload = { userId: 'user-1' }
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'dispatchWelcomeEmail',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Missing verification token in saga'
			})
		)
		expect(result).toEqual({ processed: 1, unresolved: 1 })
	})

	it('compensates token-step failure when the error is an Error instance', async () => {
		const saga = makeSaga({ status: 'in-progress' })
		sagaRepo.findStale.mockResolvedValue([saga])
		tokenRepo.createToken.mockRejectedValue(new Error('redis timeout'))
		userRepo.hardDelete.mockResolvedValue(false)

		await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createVerificationToken',
			expect.objectContaining({ lastError: 'redis timeout' })
		)
	})

	it('skips non-createUser compensation steps and completes the saga', async () => {
		const saga = makeSaga({
			status: 'compensating',
			steps: [
				{
					id: 'step-x',
					sagaId: 'saga-1',
					name: 'sendReceipt',
					status: 'failed',
					payload: {},
					attempts: 0,
					lastError: null,
					compensation: { type: 'refund', paymentId: 'p-1' },
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				}
			]
		})
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(userRepo.hardDelete).not.toHaveBeenCalled()
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'compensated'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('handles missing user record, email, non-Error dispatch failure and absent jobId', async () => {
		const saga = makeSaga({
			status: 'in-progress',
			context: { userId: 'user-1' }
		})
		saga.steps[1].status = 'completed'
		saga.steps[1].payload = { userId: 'user-1', token: 'token-1' }
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue(null)
		jobService.dispatchUseCase.mockRejectedValue('queue gone')
		const contextWithoutJobId: JobScriptContext = {
			container: context.container,
			logger: context.logger
		}

		const result = await new SagaReconcileJob().run({}, contextWithoutJobId)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'dispatchWelcomeEmail',
			expect.objectContaining({
				lastError: 'Welcome-email dispatch failed'
			})
		)
		expect(jobService.dispatchJobScript).toHaveBeenCalledWith(
			'maintenance',
			'SagaReconcileJob',
			expect.objectContaining({ getId: expect.any(Function) }),
			expect.anything()
		)
		expect(result).toEqual({ processed: 1, unresolved: 1 })
	})

	it('compensation retry failure stays unresolved and schedules another pass', async () => {
		const saga = makeSaga({
			status: 'compensating',
			steps: [
				{
					id: 'step-1',
					sagaId: 'saga-1',
					name: 'createUser',
					status: 'failed',
					payload: { userId: 'user-1' },
					attempts: 1,
					lastError: 'delete failed',
					compensation: { type: 'hardDeleteUser', userId: 'user-1' },
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				}
			]
		})
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.hardDelete.mockRejectedValue('db gone')

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createUser',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Failed to compensate user creation',
				attempts: 2
			})
		)
		expect(jobService.dispatchJobScript).toHaveBeenCalled()
		expect(result).toEqual({ processed: 1, unresolved: 1 })
	})
})
