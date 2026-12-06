import { DatabaseManager } from '@/infrastructure/databaseManager'
import { Job } from '@/lib/Job'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { Argon2 } from '@/types/libs'
import {
	createLoggerMock,
	createRepositoryManagerMock
} from '@/test-utils/mocks'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthSignupJobInterface } from '../..'
import { AuthSignupUseCase } from './AuthSignupUseCase'

describe('AuthSignupUseCase', () => {
	// Create mock logger
	const mockLogger = createLoggerMock()

	// Create mock user repository
	const userRepository = {
		findByEmail: vi.fn(),
		create: vi.fn(),
		update: vi.fn(),
		findById: vi.fn(),
		hardDelete: vi.fn()
	}
	// Create mock verification token repository
	const signUpVerificationTokenRepository = {
		createToken: vi.fn(
			async (userId: string) => `test-verification-token-${userId}`
		)
	}
	const sagaRepository = {
		create: vi.fn(async () => ({
			id: 'saga-1',
			type: 'auth.signup.v1',
			status: 'pending',
			context: {},
			createdAt: new Date(),
			updatedAt: new Date(),
			steps: []
		})),
		findById: vi.fn(),
		findStale: vi.fn(),
		updateStepStatus: vi.fn(async () => undefined),
		updateInstanceStatus: vi.fn(async () => undefined)
	}

	// Create mock repository manager
	const mockRepositoryManager = createRepositoryManagerMock({
		signUpVerificationToken: signUpVerificationTokenRepository,
		saga: sagaRepository,
		user: userRepository
	})

	// Create mock database manager
	const mockDatabaseManager = {
		initialize: vi.fn(),
		shutdown: vi.fn(),
		get: vi.fn(),
		getAll: vi.fn(() => ({})),
		getInitialized: vi.fn(() => ({})),
		getStatus: vi.fn()
	}
	// Create mock job service
	const mockJobService = {
		dispatchUseCase: vi.fn(
			async (_queue: string, _useCaseId: string, _job: Job) => undefined
		),
		dispatch: vi.fn(async () => undefined),
		dispatchJobScript: vi.fn(async () => undefined)
	}
	const transactionClient = {}
	const mockTransactionRunner = {
		withTransaction: vi.fn(async operation => operation(transactionClient))
	}

	const makeContainer = (): DependencyContainer =>
		({
			logger: mockLogger,
			repositoryManager: mockRepositoryManager,
			databaseManager: mockDatabaseManager as unknown as DatabaseManager,
			services: {
				jobService: mockJobService,
				transactionRunner: mockTransactionRunner
			},
			libs: {
				argon2: {
					hash: vi.fn(async (password: string) => `hashed_${password}`)
				} as unknown as Argon2,
				crypto: {
					randomBytes: vi.fn((size: number) => Buffer.alloc(size))
				} as unknown as typeof import('crypto')
			} as unknown as DependencyContainer['libs']
		}) as unknown as DependencyContainer
	let mockContainer: DependencyContainer

	beforeEach(() => {
		// Create mock container

		mockContainer = makeContainer()
	})

	afterEach(() => {
		vi.clearAllMocks()
	})

	it('should create a new user with pending status on successful signup', async () => {
		const container = makeContainer()
		const useCase = new AuthSignupUseCase(container)

		const job = new Job({
			id: 'test-job-id',
			attempts: 1,
			logger: container.logger
		})
		job.setData({
			name: 'John',
			surname: 'Doe',
			email: 'john.doe@example.com',
			password: 'SecurePassword123'
		})

		// Mock repository methods
		userRepository.findByEmail.mockResolvedValue(null)

		const mockCreate = vi.fn().mockResolvedValue({
			id: 'new-user-id',
			email: 'john.doe@example.com',
			status: 'pending'
		})
		userRepository.create.mockImplementation(mockCreate)

		const result = await useCase.run(job as unknown as AuthSignupJobInterface)

		expect(result.data.message).toContain('Signup successful')
		expect(result.metadata?.status).toBe('pending')
		expect(mockCreate).toHaveBeenCalledWith(
			expect.objectContaining({
				email: 'john.doe@example.com',
				status: 'pending',
				config: {}
			}),
			expect.anything()
		)
		expect(sagaRepository.create).toHaveBeenCalledWith(
			expect.objectContaining({
				type: 'auth.signup.v1',
				status: 'pending',
				context: expect.objectContaining({
					userId: 'new-user-id',
					email: 'john.doe@example.com'
				})
			}),
			expect.anything()
		)
		expect(sagaRepository.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'completed'
		)
		expect(mockTransactionRunner.withTransaction).toHaveBeenCalled()

		// The welcome-email job must carry the data UserSendWelcomeEmailUseCase
		// expects ({ email, name, token }) — not the raw signup payload.
		const welcomeJob = mockJobService.dispatchUseCase.mock.calls[0][2] as Job
		expect(mockJobService.dispatchUseCase).toHaveBeenCalledWith(
			'emails',
			expect.any(String),
			expect.any(Job)
		)
		expect(welcomeJob.getData()).toEqual({
			email: 'john.doe@example.com',
			name: 'John',
			token: 'test-verification-token-new-user-id'
		})
	})

	it('should throw error if email is already in use', async () => {
		const container = mockContainer
		const useCase = new AuthSignupUseCase(container)

		const job = new Job({
			id: 'test-job-id',
			attempts: 1,
			logger: container.logger
		})
		job.setData({
			name: 'John',
			email: 'existing@example.com',
			password: 'SecurePassword123'
		})

		// Mock the repository to return an existing user
		userRepository.findByEmail.mockResolvedValue({ id: 'existing-user-id' })

		await expect(
			useCase.run(job as unknown as AuthSignupJobInterface)
		).rejects.toThrow('Email already in use')

		await expect(
			useCase.run(job as unknown as AuthSignupJobInterface)
		).rejects.toMatchObject({ statusCode: 400 })
	})

	it('should generate verification token via repository', async () => {
		const container = makeContainer()
		const useCase = new AuthSignupUseCase(container)

		const job = new Job({
			id: 'test-job-id',
			attempts: 1,
			logger: container.logger
		})
		job.setData({
			name: 'Jane',
			email: 'jane@example.com',
			password: 'SecurePassword123'
		})

		// Mock the repository create method to capture the created user
		const mockCreate = vi.fn().mockImplementation(data => ({
			...data,
			id: 'new-user-id'
		}))
		userRepository.findByEmail.mockResolvedValue(null)
		userRepository.create.mockImplementation(mockCreate)

		const result = await useCase.run(job as unknown as AuthSignupJobInterface)

		// Verify that user was created with empty config
		expect(mockCreate).toHaveBeenCalledWith(
			expect.objectContaining({
				email: 'jane@example.com',
				status: 'pending',
				config: {}
			}),
			expect.anything()
		)

		// Verify that verification token was created via repository with the created user's ID
		expect(signUpVerificationTokenRepository.createToken).toHaveBeenCalledWith(
			'new-user-id'
		)

		// Verify response
		expect(result.data.message).toContain('Signup successful')
		expect(result.metadata?.email).toBe('jane@example.com')
	})

	it('should return empty permission validation data', async () => {
		const result = await AuthSignupUseCase.getPermissionValidationData(
			{} as unknown as AuthSignupJobInterface,
			{} as unknown as DependencyContainer
		)

		expect(result).toEqual({
			data: {},
			schema: {}
		})
	})

	it('should retrieve repositories from repository manager correctly', async () => {
		const container = makeContainer()
		const useCase = new AuthSignupUseCase(container)

		const job = new Job({
			id: 'test-job-id',
			attempts: 1,
			logger: container.logger
		})
		job.setData({
			name: 'Test',
			email: 'test@example.com',
			password: 'SecurePassword123'
		})

		userRepository.findByEmail.mockResolvedValue(null)
		userRepository.create.mockResolvedValue({
			id: 'user-123',
			email: 'test@example.com',
			status: 'pending'
		})

		await useCase.run(job as unknown as AuthSignupJobInterface)

		// Verify that both 'user' and 'signUpVerificationToken' repositories were requested
		expect(mockRepositoryManager.get).toHaveBeenCalledWith('user')
		expect(mockRepositoryManager.get).toHaveBeenCalledWith(
			'signUpVerificationToken'
		)
	})

	it('should hard-delete the user (rollback) when token creation fails', async () => {
		const container = makeContainer()
		const useCase = new AuthSignupUseCase(container)

		const job = new Job({
			id: 'test-job-id',
			attempts: 1,
			logger: container.logger
		})
		job.setData({
			name: 'Bob',
			email: 'bob@example.com',
			password: 'SecurePassword123'
		})

		userRepository.findByEmail.mockResolvedValue(null)
		userRepository.create.mockResolvedValue({
			id: 'new-user-id',
			email: 'bob@example.com',
			status: 'pending'
		})
		userRepository.hardDelete.mockResolvedValue(true)

		const tokenError = new Error('Redis unavailable')
		signUpVerificationTokenRepository.createToken.mockRejectedValue(tokenError)

		await expect(
			useCase.run(job as unknown as AuthSignupJobInterface)
		).rejects.toThrow('Redis unavailable')

		// Compensating action must have been called with the created user's id
		expect(userRepository.hardDelete).toHaveBeenCalledWith(
			'new-user-id',
			expect.anything()
		)
		expect(sagaRepository.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createUser',
			expect.objectContaining({ status: 'compensated', attempts: 1 })
		)
		expect(sagaRepository.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'compensated'
		)
	})

	it('should log an error when the rollback hard-delete also fails', async () => {
		const container = makeContainer()
		const useCase = new AuthSignupUseCase(container)

		const job = new Job({
			id: 'test-job-id',
			attempts: 1,
			logger: container.logger
		})
		job.setData({
			name: 'Carol',
			email: 'carol@example.com',
			password: 'SecurePassword123'
		})

		userRepository.findByEmail.mockResolvedValue(null)
		userRepository.create.mockResolvedValue({
			id: 'new-user-id',
			email: 'carol@example.com',
			status: 'pending'
		})

		const tokenError = new Error('Redis unavailable')
		const deleteError = new Error('Postgres unavailable')
		signUpVerificationTokenRepository.createToken.mockRejectedValue(tokenError)
		userRepository.hardDelete.mockRejectedValue(deleteError)

		await expect(
			useCase.run(job as unknown as AuthSignupJobInterface)
		).rejects.toThrow('Redis unavailable')

		expect(mockLogger.error).toHaveBeenCalledWith(
			expect.objectContaining({ error: deleteError, userId: 'new-user-id' }),
			expect.stringContaining('Failed to rollback user creation')
		)
		expect(sagaRepository.updateInstanceStatus).toHaveBeenCalledWith(
			'saga-1',
			'compensating'
		)
		expect(sagaRepository.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createUser',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Postgres unavailable',
				attempts: 1
			})
		)
		expect(mockJobService.dispatchJobScript).toHaveBeenCalledWith(
			'maintenance',
			'SagaReconcileJob',
			job,
			expect.objectContaining({
				delayMs: 60_000,
				attempts: 5,
				backoff: { type: 'exponential', delayMs: 60_000 }
			})
		)
	})

	it('should record fallback messages when failures are not Error instances', async () => {
		const container = makeContainer()
		const useCase = new AuthSignupUseCase(container)

		const job = new Job({
			id: 'test-job-id',
			attempts: 1,
			logger: container.logger
		})
		job.setData({
			name: 'Dana',
			email: 'dana@example.com',
			password: 'SecurePassword123'
		})

		userRepository.findByEmail.mockResolvedValue(null)
		userRepository.create.mockResolvedValue({
			id: 'new-user-id',
			email: 'dana@example.com',
			status: 'pending'
		})

		signUpVerificationTokenRepository.createToken.mockRejectedValue(
			'redis-string-failure'
		)
		userRepository.hardDelete.mockRejectedValue('postgres-string-failure')

		await expect(
			useCase.run(job as unknown as AuthSignupJobInterface)
		).rejects.toBe('redis-string-failure')

		expect(sagaRepository.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createVerificationToken',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Verification token creation failed'
			})
		)
		expect(sagaRepository.updateStepStatus).toHaveBeenCalledWith(
			'saga-1',
			'createUser',
			expect.objectContaining({
				status: 'failed',
				lastError: 'Failed to compensate user creation'
			})
		)
	})

	it('should still throw the token error when reconciler dispatch also fails', async () => {
		const container = makeContainer()
		const useCase = new AuthSignupUseCase(container)

		const job = new Job({
			id: 'test-job-id',
			attempts: 1,
			logger: container.logger
		})
		job.setData({
			name: 'Eve',
			email: 'eve@example.com',
			password: 'SecurePassword123'
		})

		userRepository.findByEmail.mockResolvedValue(null)
		userRepository.create.mockResolvedValue({
			id: 'new-user-id',
			email: 'eve@example.com',
			status: 'pending'
		})

		const tokenError = new Error('Redis unavailable')
		const dispatchError = new Error('Queue unavailable')
		signUpVerificationTokenRepository.createToken.mockRejectedValue(tokenError)
		userRepository.hardDelete.mockRejectedValue(new Error('Postgres down'))
		mockJobService.dispatchJobScript.mockRejectedValue(dispatchError)

		await expect(
			useCase.run(job as unknown as AuthSignupJobInterface)
		).rejects.toThrow('Redis unavailable')

		expect(mockLogger.error).toHaveBeenCalledWith(
			expect.objectContaining({ error: dispatchError, sagaId: 'saga-1' }),
			'Failed to dispatch saga reconciler after compensation failure'
		)
	})
})
