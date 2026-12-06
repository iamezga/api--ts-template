import { vi } from 'vitest'
import { BadRequestError } from '../../../../errors'
import { DependencyContainer } from '../../../../types/core/dependencyContainer'
import { AuthVerifyEmailJobInterface } from './AuthVerifyEmailJobInterface'
import { AuthVerifyEmailUseCase } from './AuthVerifyEmailUseCase'
import {
	createLoggerMock,
	createRepositoryManagerMock
} from '@/test-utils/mocks'

describe('AuthVerifyEmailUseCase', () => {
	const signUpVerificationTokenRepo = {
		verifyAndGetUserId: vi.fn()
	}

	const userRepo = {
		findById: vi.fn(),
		update: vi.fn()
	}

	const logger = createLoggerMock()

	const makeContainer = (): DependencyContainer =>
		({
			repositoryManager: createRepositoryManagerMock({
				signUpVerificationToken: signUpVerificationTokenRepo,
				user: userRepo
			}),
			logger
		}) as unknown as DependencyContainer

	const makeJob = (
		data: Record<string, unknown>
	): AuthVerifyEmailJobInterface =>
		({
			getData: () => data,
			logger,
			getAttempts: () => 1
		}) as unknown as AuthVerifyEmailJobInterface

	const mockUser = {
		id: 'user-123',
		email: 'john.doe@example.com',
		name: 'John',
		surname: 'Doe',
		status: 'pending',
		lastLogin: null,
		config: {},
		createdAt: new Date('2024-01-01'),
		updatedAt: new Date('2024-01-01'),
		deletedAt: null
	}

	const validToken = 'a'.repeat(64) // 64 char hex token

	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('should have undefined permission for public use case', () => {
		expect(AuthVerifyEmailUseCase.permission).toBeUndefined()
	})

	it('should return empty permission validation data', async () => {
		const result = await AuthVerifyEmailUseCase.getPermissionValidationData(
			{} as unknown as AuthVerifyEmailJobInterface,
			{} as unknown as DependencyContainer
		)

		expect(result).toEqual({
			data: {},
			schema: {}
		})
	})

	it('should verify valid email token and activate user', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(mockUser)
		userRepo.update.mockResolvedValue({
			...mockUser,
			status: 'active',
			emailVerifiedAt: new Date()
		})

		const job = makeJob({ token: validToken })
		const result = await useCase.run(job)

		// Verify token lookup via repository
		expect(signUpVerificationTokenRepo.verifyAndGetUserId).toHaveBeenCalledWith(
			validToken
		)

		// Verify user lookup
		expect(userRepo.findById).toHaveBeenCalledWith('user-123')

		// Verify user update with active status
		expect(userRepo.update).toHaveBeenCalledWith('user-123', {
			status: 'active',
			emailVerifiedAt: expect.any(Date)
		})

		expect(result.data.message).toBe(
			'Email verified successfully. Account is now active.'
		)
		expect(result.metadata?.status).toBe('active')
	})

	it('should throw BadRequestError for invalid token', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue(null)

		const job = makeJob({ token: validToken })

		await expect(useCase.run(job)).rejects.toThrow(BadRequestError)
		await expect(useCase.run(job)).rejects.toThrow('Invalid verification token')

		expect(userRepo.findById).not.toHaveBeenCalled()
	})

	it('should throw BadRequestError for expired token', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue(null)

		const job = makeJob({ token: validToken })

		await expect(useCase.run(job)).rejects.toThrow(BadRequestError)
	})

	it('should throw BadRequestError if user not found', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(null)

		const job = makeJob({ token: validToken })

		await expect(useCase.run(job)).rejects.toThrow(BadRequestError)
		await expect(useCase.run(job)).rejects.toThrow('User not found')

		expect(userRepo.update).not.toHaveBeenCalled()
	})

	it('should reject verification for invited users', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)
		const invitedUser = {
			...mockUser,
			status: 'invited'
		}

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(invitedUser)

		const job = makeJob({ token: validToken })

		await expect(useCase.run(job)).rejects.toThrow(BadRequestError)
		await expect(useCase.run(job)).rejects.toThrow(
			'Account was invited - use the invite link to set your password'
		)
		expect(userRepo.update).not.toHaveBeenCalled()
	})

	it('should return success message if user is already active', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		const activeUser = {
			...mockUser,
			status: 'active'
		}

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(activeUser)

		const job = makeJob({ token: validToken })
		const result = await useCase.run(job)

		expect(result.data.message).toBe(
			'Email already verified. Account is already active.'
		)
		expect(result.metadata?.status).toBe('active')

		// Should NOT update user since already active
		expect(userRepo.update).not.toHaveBeenCalled()
	})

	it('should return proper response structure on success', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(mockUser)
		userRepo.update.mockResolvedValue({
			...mockUser,
			status: 'active',
			emailVerifiedAt: new Date()
		})

		const job = makeJob({ token: validToken })
		const result = await useCase.run(job)

		expect(result).toHaveProperty('data')
		expect(result).toHaveProperty('metadata')
		expect(result.data).toHaveProperty('message')
		expect(result.metadata).toHaveProperty('attempts')
		expect(result.metadata).toHaveProperty('status')
	})

	it('should return proper response structure when already active', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		const activeUser = {
			...mockUser,
			status: 'active'
		}

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(activeUser)

		const job = makeJob({ token: validToken })
		const result = await useCase.run(job)

		expect(result).toHaveProperty('data')
		expect(result).toHaveProperty('metadata')
		expect(result.data).toHaveProperty('message')
		expect(result.metadata).toHaveProperty('attempts')
		expect(result.metadata).toHaveProperty('status')
		expect(result.metadata?.status).toBe('active')
	})

	it('should set emailVerifiedAt timestamp when verifying email', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		const beforeTime = new Date()

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(mockUser)

		const updatedUserWithTimestamp = {
			...mockUser,
			status: 'active',
			emailVerifiedAt: new Date()
		}

		userRepo.update.mockResolvedValue(updatedUserWithTimestamp)

		const job = makeJob({ token: validToken })
		await useCase.run(job)

		const afterTime = new Date()

		expect(userRepo.update).toHaveBeenCalledWith('user-123', {
			status: 'active',
			emailVerifiedAt: expect.any(Date)
		})

		// Verify the timestamp is in the expected range
		const updateCall = userRepo.update.mock.calls[0]
		const emailVerifiedAt = updateCall[1].emailVerifiedAt
		expect(emailVerifiedAt.getTime()).toBeGreaterThanOrEqual(
			beforeTime.getTime()
		)
		expect(emailVerifiedAt.getTime()).toBeLessThanOrEqual(afterTime.getTime())
	})

	it('should handle multiple verification attempts with same token', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		// First attempt: token is valid, user pending
		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(mockUser)
		userRepo.update.mockResolvedValue({
			...mockUser,
			status: 'active',
			emailVerifiedAt: new Date()
		})

		const job = makeJob({ token: validToken })
		const result1 = await useCase.run(job)

		expect(result1.data.message).toBe(
			'Email verified successfully. Account is now active.'
		)
		expect(result1.metadata?.status).toBe('active')

		// Second attempt: token verification should fail (token consumed)
		vi.clearAllMocks()
		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue(null)

		const job2 = makeJob({ token: validToken })

		await expect(useCase.run(job2)).rejects.toThrow(BadRequestError)
	})

	it('should handle verification for different users', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		const user1 = { ...mockUser, id: 'user-1', email: 'user1@example.com' }
		const user2 = { ...mockUser, id: 'user-2', email: 'user2@example.com' }

		// Verify user 1
		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-1')
		userRepo.findById.mockResolvedValue(user1)
		userRepo.update.mockResolvedValue({
			...user1,
			status: 'active',
			emailVerifiedAt: new Date()
		})

		const job1 = makeJob({ token: 'token-user1' })
		const result1 = await useCase.run(job1)

		expect(result1.data.message).toBe(
			'Email verified successfully. Account is now active.'
		)

		vi.clearAllMocks()

		// Verify user 2
		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-2')
		userRepo.findById.mockResolvedValue(user2)
		userRepo.update.mockResolvedValue({
			...user2,
			status: 'active',
			emailVerifiedAt: new Date()
		})

		const job2 = makeJob({ token: 'token-user2' })
		const result2 = await useCase.run(job2)

		expect(result2.data.message).toBe(
			'Email verified successfully. Account is now active.'
		)
	})

	it('should return attempts count in metadata', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(mockUser)
		userRepo.update.mockResolvedValue({
			...mockUser,
			status: 'active',
			emailVerifiedAt: new Date()
		})

		const jobWithAttempts = {
			getData: () => ({ token: validToken }),
			logger,
			getAttempts: () => 3
		} as unknown as AuthVerifyEmailJobInterface

		const result = await useCase.run(jobWithAttempts)

		expect(result.metadata?.attempts).toBe(3)
	})

	it('should handle empty token string', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue(null)

		const job = makeJob({ token: '' })

		await expect(useCase.run(job)).rejects.toThrow(BadRequestError)
	})

	it('should handle various token formats', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		const tokens = [
			'short-token',
			'very-long-token-' + 'x'.repeat(100),
			'token-with-special-chars-!@#$'
		]

		for (const token of tokens) {
			vi.clearAllMocks()

			signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue(null)

			const job = makeJob({ token })

			await expect(useCase.run(job)).rejects.toThrow(BadRequestError)
			expect(
				signUpVerificationTokenRepo.verifyAndGetUserId
			).toHaveBeenCalledWith(token)
		}
	})

	it('should not update user if token verification fails', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue(null)

		const job = makeJob({ token: validToken })

		await expect(useCase.run(job)).rejects.toThrow(BadRequestError)

		expect(userRepo.findById).not.toHaveBeenCalled()
		expect(userRepo.update).not.toHaveBeenCalled()
	})

	it('should not update user if user lookup fails', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(null)

		const job = makeJob({ token: validToken })

		await expect(useCase.run(job)).rejects.toThrow(BadRequestError)

		expect(userRepo.update).not.toHaveBeenCalled()
	})

	it('should change status from pending to active', async () => {
		const container = makeContainer()
		const useCase = new AuthVerifyEmailUseCase(container)

		const pendingUser = {
			...mockUser,
			status: 'pending'
		}

		signUpVerificationTokenRepo.verifyAndGetUserId.mockResolvedValue('user-123')
		userRepo.findById.mockResolvedValue(pendingUser)
		userRepo.update.mockResolvedValue({
			...pendingUser,
			status: 'active',
			emailVerifiedAt: new Date()
		})

		const job = makeJob({ token: validToken })
		const result = await useCase.run(job)

		expect(result.metadata?.status).toBe('active')

		// Verify update was called with correct status change
		expect(userRepo.update).toHaveBeenCalledWith('user-123', {
			status: 'active',
			emailVerifiedAt: expect.any(Date)
		})
	})
})
