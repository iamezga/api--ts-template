import { vi } from 'vitest'
import { SagaReconcileJob } from './SagaReconcileJob'
import { SagaInstance, SagaStep } from '@/modules/saga/entities/Saga'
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

const makePasswordResetStep = (
	name: string,
	status: SagaStep['status'],
	attempts = 0
): SagaStep => ({
	id: `step-${name}`,
	sagaId: 'saga-1',
	name,
	status,
	payload: { userId: 'user-1' },
	attempts,
	lastError: null,
	compensation: null,
	createdAt: new Date('2026-12-06T12:00:00Z'),
	updatedAt: new Date('2026-12-06T12:00:00Z')
})

const makePasswordResetSaga = (
	steps: SagaStep[],
	overrides: Partial<SagaInstance> = {}
): SagaInstance =>
	makeSaga({
		type: 'auth.passwordReset.v1',
		status: 'in-progress',
		steps,
		...overrides
	})

const makeInviteStep = (
	name: string,
	status: SagaStep['status'],
	attempts = 0,
	payload: SagaStep['payload'] = { userId: 'user-1' }
): SagaStep => ({
	id: `step-${name}`,
	sagaId: 'saga-1',
	name,
	status,
	payload,
	attempts,
	lastError: null,
	compensation: null,
	createdAt: new Date('2026-12-06T12:00:00Z'),
	updatedAt: new Date('2026-12-06T12:00:00Z')
})

const makeInviteSaga = (
	steps?: SagaStep[],
	overrides: Partial<SagaInstance> = {}
): SagaInstance =>
	makeSaga({
		type: 'user.invite.v1',
		status: 'in-progress',
		steps: steps ?? [
			{
				...makeInviteStep('createUser', 'completed'),
				compensation: { type: 'hardDeleteUser', userId: 'user-1' }
			},
			makeInviteStep('createInviteToken', 'pending'),
			makeInviteStep('dispatchInviteEmail', 'pending')
		],
		...overrides
	})

const makeInviteAcceptSaga = (
	steps: SagaStep[],
	overrides: Partial<SagaInstance> = {}
): SagaInstance =>
	makeSaga({
		type: 'user.invite.accept.v1',
		status: 'in-progress',
		steps,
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
	let passwordRecoveryTokenRepo: {
		deleteAllUserTokens: ReturnType<typeof vi.fn>
	}
	let sessionRepo: {
		deleteAllUserSessions: ReturnType<typeof vi.fn>
	}
	let inviteTokenRepo: {
		verifyAndGetUserId: ReturnType<typeof vi.fn>
		createToken: ReturnType<typeof vi.fn>
		deleteAllUserTokens: ReturnType<typeof vi.fn>
	}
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
		passwordRecoveryTokenRepo = {
			deleteAllUserTokens: vi.fn()
		}
		sessionRepo = {
			deleteAllUserSessions: vi.fn()
		}
		inviteTokenRepo = {
			verifyAndGetUserId: vi.fn(),
			createToken: vi.fn(),
			deleteAllUserTokens: vi.fn()
		}
		const container = {
			repositoryManager: {
				get: vi.fn((key: string) => {
					if (key === 'saga') return sagaRepo
					if (key === 'signUpVerificationToken') return tokenRepo
					if (key === 'passwordRecoveryToken') {
						return passwordRecoveryTokenRepo
					}
					if (key === 'session') return sessionRepo
					if (key === 'inviteToken') return inviteTokenRepo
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

	it('resumes a password-reset saga and skips completed cleanup steps', async () => {
		const saga = makeSaga({
			type: 'auth.passwordReset.v1',
			status: 'pending',
			steps: [
				{
					id: 'step-1',
					sagaId: 'saga-1',
					name: 'updatePassword',
					status: 'completed',
					payload: { userId: 'user-1' },
					attempts: 0,
					lastError: null,
					compensation: null,
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				},
				{
					id: 'step-2',
					sagaId: 'saga-1',
					name: 'consumeRecoveryTokens',
					status: 'completed',
					payload: { userId: 'user-1' },
					attempts: 1,
					lastError: null,
					compensation: null,
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				},
				{
					id: 'step-3',
					sagaId: 'saga-1',
					name: 'revokeSessions',
					status: 'pending',
					payload: { userId: 'user-1' },
					attempts: 0,
					lastError: null,
					compensation: null,
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				},
				{
					id: 'step-4',
					sagaId: 'saga-1',
					name: 'sendConfirmation',
					status: 'pending',
					payload: { userId: 'user-1' },
					attempts: 0,
					lastError: null,
					compensation: null,
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				}
			]
		})
		sagaRepo.findStale.mockResolvedValue([saga])
		sessionRepo.deleteAllUserSessions.mockResolvedValue(undefined)
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})

		await new SagaReconcileJob().run({}, context)

		expect(passwordRecoveryTokenRepo.deleteAllUserTokens).not.toHaveBeenCalled()
		expect(sessionRepo.deleteAllUserSessions).toHaveBeenCalledWith('user-1')
		expect(jobService.dispatchUseCase).toHaveBeenCalledWith(
			'emails',
			'auth.email.password.reset.confirmation',
			expect.any(Object),
			expect.objectContaining({ priority: 8, attempts: 5 })
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
	})

	it('dead-letters a password-reset cleanup step after max attempts', async () => {
		const saga = makeSaga({
			type: 'auth.passwordReset.v1',
			status: 'in-progress',
			steps: [
				{
					id: 'step-1',
					sagaId: 'saga-1',
					name: 'updatePassword',
					status: 'completed',
					payload: { userId: 'user-1' },
					attempts: 0,
					lastError: null,
					compensation: null,
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				},
				{
					id: 'step-2',
					sagaId: 'saga-1',
					name: 'consumeRecoveryTokens',
					status: 'failed',
					payload: { userId: 'user-1' },
					attempts: 4,
					lastError: 'redis unavailable',
					compensation: null,
					createdAt: new Date('2026-12-06T12:00:00Z'),
					updatedAt: new Date('2026-12-06T12:00:00Z')
				}
			]
		})
		sagaRepo.findStale.mockResolvedValue([saga])
		passwordRecoveryTokenRepo.deleteAllUserTokens.mockRejectedValue(
			new Error('redis unavailable')
		)

		await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'consumeRecoveryTokens',
			expect.objectContaining({
				status: 'failed',
				attempts: 5
			})
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({ sagaType: 'auth.passwordReset.v1' }),
			{ actorType: 'system' },
			expect.objectContaining({ severity: 'critical' })
		)
	})

	it('dead-letters an unknown saga type', async () => {
		const saga = makeSaga({ type: 'auth.unknown.v1' })
		sagaRepo.findStale.mockResolvedValue([saga])

		await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({
				error: 'Unsupported saga type: auth.unknown.v1'
			}),
			{ actorType: 'system' },
			expect.objectContaining({ severity: 'critical' })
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

	it('skips a createUser step whose compensation type is unsupported', async () => {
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
					compensation: { type: 'archiveUser', userId: 'user-1' },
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

	it('dead-letters a compensating password-reset saga', async () => {
		const saga = makePasswordResetSaga([], { status: 'compensating' })
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({
				error: 'Unexpected compensating password-reset saga'
			}),
			{ actorType: 'system' },
			expect.objectContaining({ severity: 'critical' })
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('dead-letters a password-reset saga missing userId', async () => {
		const saga = makePasswordResetSaga(
			[makePasswordResetStep('consumeRecoveryTokens', 'pending')],
			{ context: {} }
		)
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

	it('completes a pending consumeRecoveryTokens step and finishes the saga', async () => {
		const saga = makePasswordResetSaga([
			makePasswordResetStep('updatePassword', 'completed'),
			makePasswordResetStep('consumeRecoveryTokens', 'pending')
		])
		sagaRepo.findStale.mockResolvedValue([saga])
		passwordRecoveryTokenRepo.deleteAllUserTokens.mockResolvedValue(undefined)

		const result = await new SagaReconcileJob().run({}, context)

		expect(passwordRecoveryTokenRepo.deleteAllUserTokens).toHaveBeenCalledWith(
			'user-1'
		)
		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'consumeRecoveryTokens',
			expect.objectContaining({
				status: 'completed',
				payload: { userId: 'user-1' },
				attempts: 1
			})
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('marks revokeSessions failure with a non-Error and stays unresolved', async () => {
		const saga = makePasswordResetSaga([
			makePasswordResetStep('consumeRecoveryTokens', 'completed'),
			makePasswordResetStep('revokeSessions', 'failed', 1)
		])
		sagaRepo.findStale.mockResolvedValue([saga])
		sessionRepo.deleteAllUserSessions.mockRejectedValue('redis gone')

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'revokeSessions',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Password-reset recovery step failed',
				attempts: 2
			})
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'in-progress'
		)
		expect(sagaRepo.updateInstanceStatus).not.toHaveBeenCalledWith(
			'saga-1',
			'dead'
		)
		expect(jobService.dispatchJobScript).toHaveBeenCalledWith(
			'maintenance',
			'SagaReconcileJob',
			expect.any(Object),
			expect.objectContaining({ delayMs: 60_000, attempts: 5 })
		)
		expect(result).toEqual({ processed: 1, unresolved: 1 })
	})

	it('dead-letters sendConfirmation after max attempts', async () => {
		const saga = makePasswordResetSaga(
			[
				makePasswordResetStep('consumeRecoveryTokens', 'completed'),
				makePasswordResetStep('revokeSessions', 'completed'),
				makePasswordResetStep('sendConfirmation', 'failed', 4)
			],
			{ context: { userId: 'user-1' } }
		)
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue(null)
		jobService.dispatchUseCase.mockRejectedValue(new Error('queue down'))

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'sendConfirmation',
			expect.objectContaining({ status: 'failed', attempts: 5 })
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({ sagaType: 'auth.passwordReset.v1' }),
			{ actorType: 'system' },
			expect.objectContaining({ severity: 'critical' })
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('falls back to empty email and name when the user lookup fails', async () => {
		const saga = makePasswordResetSaga(
			[
				makePasswordResetStep('consumeRecoveryTokens', 'completed'),
				makePasswordResetStep('revokeSessions', 'completed'),
				makePasswordResetStep('sendConfirmation', 'pending')
			],
			{ context: { userId: 'user-1' } }
		)
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue(null)

		const result = await new SagaReconcileJob().run({}, context)

		const confirmationJob = jobService.dispatchUseCase.mock.calls[0][2]
		expect(confirmationJob.getData()).toEqual({ email: '', name: '' })
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('completes a password-reset saga with no pending steps', async () => {
		const saga = makePasswordResetSaga(
			[makePasswordResetStep('updatePassword', 'completed')],
			{ context: { userId: 'user-1' } }
		)
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(passwordRecoveryTokenRepo.deleteAllUserTokens).not.toHaveBeenCalled()
		expect(sessionRepo.deleteAllUserSessions).not.toHaveBeenCalled()
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('resumes a stale invite saga reusing the stored token', async () => {
		const saga = makeInviteSaga()
		saga.steps[1].payload = { userId: 'user-1', token: 'invite-token-1' }
		sagaRepo.findStale.mockResolvedValue([saga])
		inviteTokenRepo.verifyAndGetUserId.mockResolvedValue('user-1')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})

		const result = await new SagaReconcileJob().run({}, context)

		expect(inviteTokenRepo.verifyAndGetUserId).toHaveBeenCalledWith(
			'invite-token-1'
		)
		expect(inviteTokenRepo.createToken).not.toHaveBeenCalled()
		expect(jobService.dispatchUseCase).toHaveBeenCalledWith(
			'emails',
			'user.email.invite',
			expect.any(Object),
			expect.objectContaining({ priority: 8, attempts: 5 })
		)
		const inviteJob = jobService.dispatchUseCase.mock.calls[0][2]
		expect(inviteJob.getData()).toMatchObject({
			email: 'user@example.com',
			name: 'Ada',
			token: 'invite-token-1'
		})
		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'dispatchInviteEmail',
			expect.objectContaining({ status: 'completed' })
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('creates a new invite token when the stored one is invalid', async () => {
		const saga = makeInviteSaga()
		saga.steps[1].payload = { userId: 'user-1', token: 'stale-token' }
		sagaRepo.findStale.mockResolvedValue([saga])
		inviteTokenRepo.verifyAndGetUserId.mockResolvedValue(null)
		inviteTokenRepo.createToken.mockResolvedValue('fresh-token')
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})

		await new SagaReconcileJob().run({}, context)

		expect(inviteTokenRepo.createToken).toHaveBeenCalledWith('user-1', 604_800)
		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createInviteToken',
			expect.objectContaining({
				status: 'completed',
				payload: { userId: 'user-1', token: 'fresh-token' }
			})
		)
		const inviteJob = jobService.dispatchUseCase.mock.calls[0][2]
		expect(inviteJob.getData()).toMatchObject({ token: 'fresh-token' })
	})

	it('compensates the invited user when invite token creation fails', async () => {
		const saga = makeInviteSaga()
		sagaRepo.findStale.mockResolvedValue([saga])
		inviteTokenRepo.createToken.mockRejectedValue(new Error('redis down'))
		userRepo.hardDelete.mockResolvedValue(false)

		await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createInviteToken',
			expect.objectContaining({
				status: 'failed',
				lastError: 'redis down',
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

	it('marks invite-email dispatch failure unresolved below max attempts', async () => {
		const saga = makeInviteSaga([
			{
				...makeInviteStep('createUser', 'completed'),
				compensation: { type: 'hardDeleteUser', userId: 'user-1' }
			},
			makeInviteStep('createInviteToken', 'completed', 0, {
				userId: 'user-1',
				token: 'invite-token-1'
			}),
			makeInviteStep('dispatchInviteEmail', 'pending')
		])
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
			'dispatchInviteEmail',
			expect.objectContaining({
				status: 'failed',
				lastError: 'smtp down',
				attempts: 1
			})
		)
		expect(sagaRepo.updateInstanceStatus).not.toHaveBeenCalledWith(
			'saga-1',
			'dead'
		)
		expect(jobService.dispatchJobScript).toHaveBeenCalledWith(
			'maintenance',
			'SagaReconcileJob',
			expect.any(Object),
			expect.objectContaining({ delayMs: 60_000, attempts: 5 })
		)
		expect(result).toEqual({ processed: 1, unresolved: 1 })
	})

	it('dead-letters the invite-email step after max attempts', async () => {
		const saga = makeInviteSaga([
			{
				...makeInviteStep('createUser', 'completed'),
				compensation: { type: 'hardDeleteUser', userId: 'user-1' }
			},
			makeInviteStep('createInviteToken', 'completed', 0, {
				userId: 'user-1',
				token: 'invite-token-1'
			}),
			makeInviteStep('dispatchInviteEmail', 'failed', 4)
		])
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
			'dispatchInviteEmail',
			expect.objectContaining({ status: 'failed', attempts: 5 })
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({ sagaType: 'user.invite.v1' }),
			{ actorType: 'system' },
			expect.objectContaining({ severity: 'critical' })
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('dead-letters an invite saga missing userId in its context', async () => {
		const saga = makeInviteSaga(undefined, { context: {} })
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

	it('completes an invite saga whose steps are already done', async () => {
		const saga = makeInviteSaga([
			{
				...makeInviteStep('createUser', 'completed'),
				compensation: { type: 'hardDeleteUser', userId: 'user-1' }
			},
			makeInviteStep('createInviteToken', 'completed', 0, {
				userId: 'user-1',
				token: 'invite-token-1'
			}),
			makeInviteStep('dispatchInviteEmail', 'completed')
		])
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(inviteTokenRepo.createToken).not.toHaveBeenCalled()
		expect(jobService.dispatchUseCase).not.toHaveBeenCalled()
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('falls back to empty email and name for an invite-accept welcome job', async () => {
		const saga = makeInviteAcceptSaga(
			[
				makeInviteStep('activateUser', 'completed'),
				makeInviteStep('consumeInviteTokens', 'completed'),
				makeInviteStep('sendWelcomeEmail', 'pending')
			],
			{ context: { userId: 'user-1' } }
		)
		sagaRepo.findStale.mockResolvedValue([saga])
		inviteTokenRepo.deleteAllUserTokens.mockResolvedValue(1)
		userRepo.findById.mockResolvedValue(null)

		const result = await new SagaReconcileJob().run({}, context)

		const welcomeJob = jobService.dispatchUseCase.mock.calls[0][2]
		expect(welcomeJob.getData()).toEqual({ email: '', name: '' })
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('marks invite-token failure with a non-Error and compensates', async () => {
		const saga = makeInviteSaga()
		sagaRepo.findStale.mockResolvedValue([saga])
		inviteTokenRepo.createToken.mockRejectedValue('redis down')
		userRepo.hardDelete.mockResolvedValue(false)

		await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createInviteToken',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Invite token creation failed',
				attempts: 1
			})
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'compensated'
		)
	})

	it('falls back to empty email and name and non-Error message for invite email failure', async () => {
		const saga = makeInviteSaga(
			[
				{
					...makeInviteStep('createUser', 'completed'),
					compensation: { type: 'hardDeleteUser', userId: 'user-1' }
				},
				makeInviteStep('createInviteToken', 'completed', 0, {
					userId: 'user-1',
					token: 'invite-token-1'
				}),
				makeInviteStep('dispatchInviteEmail', 'pending')
			],
			{ context: { userId: 'user-1' } }
		)
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue(null)
		jobService.dispatchUseCase.mockRejectedValue('queue gone')

		const result = await new SagaReconcileJob().run({}, context)

		const inviteJob = jobService.dispatchUseCase.mock.calls[0][2]
		expect(inviteJob.getData()).toMatchObject({
			email: '',
			name: '',
			token: 'invite-token-1'
		})
		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'dispatchInviteEmail',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Invite-email dispatch failed'
			})
		)
		expect(result).toEqual({ processed: 1, unresolved: 1 })
	})

	it('fails the invite-email step when no token exists in the saga', async () => {
		const saga = makeInviteSaga([
			{
				...makeInviteStep('createUser', 'completed'),
				compensation: { type: 'hardDeleteUser', userId: 'user-1' }
			},
			makeInviteStep('createInviteToken', 'completed', 0, {
				userId: 'user-1'
			}),
			makeInviteStep('dispatchInviteEmail', 'pending')
		])
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'dispatchInviteEmail',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Missing invite token in saga'
			})
		)
		expect(result).toEqual({ processed: 1, unresolved: 1 })
	})

	it('resumes an invite-accept saga and cleans invite tokens', async () => {
		const saga = makeInviteAcceptSaga([
			makeInviteStep('activateUser', 'completed'),
			makeInviteStep('consumeInviteTokens', 'pending'),
			makeInviteStep('sendWelcomeEmail', 'pending')
		])
		sagaRepo.findStale.mockResolvedValue([saga])
		inviteTokenRepo.deleteAllUserTokens.mockResolvedValue(1)
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})

		const result = await new SagaReconcileJob().run({}, context)

		expect(inviteTokenRepo.deleteAllUserTokens).toHaveBeenCalledWith('user-1')
		expect(jobService.dispatchUseCase).toHaveBeenCalledWith(
			'emails',
			'user.email.welcome',
			expect.any(Object),
			expect.objectContaining({ priority: 8, attempts: 5 })
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('marks invite-accept token cleanup failures unresolved', async () => {
		const saga = makeInviteAcceptSaga([
			makeInviteStep('activateUser', 'completed'),
			makeInviteStep('consumeInviteTokens', 'pending'),
			makeInviteStep('sendWelcomeEmail', 'pending')
		])
		sagaRepo.findStale.mockResolvedValue([saga])
		inviteTokenRepo.deleteAllUserTokens.mockRejectedValue(
			new Error('redis unavailable')
		)

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'consumeInviteTokens',
			expect.objectContaining({
				status: 'failed',
				lastError: 'redis unavailable',
				attempts: 1
			})
		)
		expect(result).toEqual({ processed: 1, unresolved: 1 })
	})

	it('dead-letters an invite-accept saga missing userId', async () => {
		const saga = makeInviteAcceptSaga(
			[
				makeInviteStep('activateUser', 'completed'),
				makeInviteStep('consumeInviteTokens', 'pending'),
				makeInviteStep('sendWelcomeEmail', 'pending')
			],
			{ context: {} }
		)
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('skips an already-completed consumeInviteTokens step', async () => {
		const saga = makeInviteAcceptSaga([
			makeInviteStep('activateUser', 'completed'),
			makeInviteStep('consumeInviteTokens', 'completed'),
			makeInviteStep('sendWelcomeEmail', 'pending')
		])
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})

		const result = await new SagaReconcileJob().run({}, context)

		expect(inviteTokenRepo.deleteAllUserTokens).not.toHaveBeenCalled()
		expect(jobService.dispatchUseCase).toHaveBeenCalledWith(
			'emails',
			'user.email.welcome',
			expect.any(Object),
			expect.objectContaining({ priority: 8, attempts: 5 })
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('marks invite-accept welcome-email failure unresolved with fallback message', async () => {
		const saga = makeInviteAcceptSaga([
			makeInviteStep('activateUser', 'completed'),
			makeInviteStep('consumeInviteTokens', 'completed'),
			makeInviteStep('sendWelcomeEmail', 'pending')
		])
		sagaRepo.findStale.mockResolvedValue([saga])
		userRepo.findById.mockResolvedValue({
			id: 'user-1',
			name: 'Ada',
			email: 'user@example.com'
		})
		jobService.dispatchUseCase.mockRejectedValue('queue gone')

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'sendWelcomeEmail',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Invite-accept recovery step failed',
				attempts: 1
			})
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'in-progress'
		)
		expect(result).toEqual({ processed: 1, unresolved: 1 })
	})

	it('dead-letters a compensating invite-accept saga', async () => {
		const saga = makeInviteAcceptSaga(
			[
				makeInviteStep('activateUser', 'completed'),
				makeInviteStep('consumeInviteTokens', 'pending'),
				makeInviteStep('sendWelcomeEmail', 'pending')
			],
			{ status: 'compensating' }
		)
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({
				error: 'Unexpected compensating invite-accept saga'
			}),
			{ actorType: 'system' },
			expect.objectContaining({ severity: 'critical' })
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('completes an invite-accept saga with all steps already done', async () => {
		const saga = makeInviteAcceptSaga([
			makeInviteStep('activateUser', 'completed'),
			makeInviteStep('consumeInviteTokens', 'completed'),
			makeInviteStep('sendWelcomeEmail', 'completed')
		])
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(inviteTokenRepo.deleteAllUserTokens).not.toHaveBeenCalled()
		expect(jobService.dispatchUseCase).not.toHaveBeenCalled()
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('completes an invite-accept saga missing the welcome step', async () => {
		const saga = makeInviteAcceptSaga([
			makeInviteStep('activateUser', 'completed'),
			makeInviteStep('consumeInviteTokens', 'completed')
		])
		sagaRepo.findStale.mockResolvedValue([saga])

		const result = await new SagaReconcileJob().run({}, context)

		expect(jobService.dispatchUseCase).not.toHaveBeenCalled()
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})

	it('dead-letters an invite-accept recovery step after max attempts', async () => {
		const saga = makeInviteAcceptSaga([
			makeInviteStep('activateUser', 'completed'),
			makeInviteStep('consumeInviteTokens', 'failed', 4),
			makeInviteStep('sendWelcomeEmail', 'pending')
		])
		sagaRepo.findStale.mockResolvedValue([saga])
		inviteTokenRepo.deleteAllUserTokens.mockRejectedValue(
			new Error('redis unavailable')
		)

		const result = await new SagaReconcileJob().run({}, context)

		expect(sagaRepo.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'consumeInviteTokens',
			expect.objectContaining({ status: 'failed', attempts: 5 })
		)
		expect(sagaRepo.updateInstanceStatus).toHaveBeenCalledWith('saga-1', 'dead')
		expect(auditService.record).toHaveBeenCalledWith(
			'saga.dead_letter',
			expect.any(Object),
			'saga',
			'saga-1',
			expect.objectContaining({ sagaType: 'user.invite.accept.v1' }),
			{ actorType: 'system' },
			expect.objectContaining({ severity: 'critical' })
		)
		expect(result).toEqual({ processed: 1, unresolved: 0 })
	})
})
