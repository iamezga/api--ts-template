import { vi } from 'vitest'
import { RedisClientType } from 'redis'
import {
	createContainerMock,
	createLoggerMock
} from '../../../test-utils/mocks'
import { SignUpVerificationTokenRepository } from './SignUpVerificationTokenRepository'

describe('SignUpVerificationTokenRepository', () => {
	let repository: SignUpVerificationTokenRepository
	let dbMock: {
		get: ReturnType<typeof vi.fn>
		sMembers: ReturnType<typeof vi.fn>
		multi: ReturnType<typeof vi.fn>
	}
	let multiChainMock: {
		sAdd: ReturnType<typeof vi.fn>
		setEx: ReturnType<typeof vi.fn>
		del: ReturnType<typeof vi.fn>
		sRem: ReturnType<typeof vi.fn>
		exec: ReturnType<typeof vi.fn>
	}
	let loggerMock: ReturnType<typeof createLoggerMock>
	let containerMock: ReturnType<typeof createContainerMock>

	beforeEach(() => {
		multiChainMock = {
			sAdd: vi.fn().mockReturnThis(),
			setEx: vi.fn().mockReturnThis(),
			del: vi.fn().mockReturnThis(),
			sRem: vi.fn().mockReturnThis(),
			exec: vi.fn()
		}
		dbMock = {
			get: vi.fn(),
			sMembers: vi.fn(),
			multi: vi.fn().mockReturnValue(multiChainMock)
		}

		loggerMock = createLoggerMock()
		containerMock = createContainerMock({ logger: loggerMock })

		repository = new SignUpVerificationTokenRepository(
			dbMock as unknown as RedisClientType,
			containerMock
		)
	})

	it('should initialize repository and log debug', () => {
		expect(loggerMock.debug).toHaveBeenCalledWith(
			'Repository initialized: signUpVerificationToken'
		)
	})

	describe('createToken', () => {
		it('should create a token with the default TTL', async () => {
			multiChainMock.exec.mockResolvedValue([1, 'OK'])

			const token = await repository.createToken('user-1')

			expect(token).toMatch(/^[0-9a-f]{64}$/)
			expect(multiChainMock.sAdd).toHaveBeenCalledWith(
				'user_sign_up_verification_tokens:user-1',
				token
			)
			expect(multiChainMock.setEx).toHaveBeenCalledWith(
				`sign_up_verification:${token}`,
				900,
				'user-1'
			)
		})

		it('should create a token with a custom TTL', async () => {
			multiChainMock.exec.mockResolvedValue([1, 'OK'])

			const token = await repository.createToken('user-1', 60)

			expect(multiChainMock.setEx).toHaveBeenCalledWith(
				`sign_up_verification:${token}`,
				60,
				'user-1'
			)
			expect(loggerMock.debug).toHaveBeenCalledWith(
				expect.objectContaining({ userId: 'user-1' }),
				'Sign-up verification token created'
			)
		})

		it('should throw when sAdd fails', async () => {
			multiChainMock.exec.mockResolvedValue([0, 'OK'])

			await expect(repository.createToken('user-1')).rejects.toThrow(
				'Failed to create sign-up verification token'
			)
		})

		it('should throw when setEx does not return OK', async () => {
			multiChainMock.exec.mockResolvedValue([1, 'NO'])

			await expect(repository.createToken('user-1')).rejects.toThrow(
				'Failed to create sign-up verification token'
			)
		})
	})

	describe('verifyAndGetUserId', () => {
		it('should return the user id for a valid token', async () => {
			dbMock.get.mockResolvedValue('user-1')

			const result = await repository.verifyAndGetUserId('token-1')

			expect(dbMock.get).toHaveBeenCalledWith(
				'sign_up_verification:token-1'
			)
			expect(result).toBe('user-1')
		})

		it('should return null for an invalid or expired token', async () => {
			dbMock.get.mockResolvedValue(null)

			const result = await repository.verifyAndGetUserId('bad-token')

			expect(result).toBeNull()
			expect(loggerMock.debug).toHaveBeenCalledWith(
				expect.objectContaining({ tokenLength: 'bad-token'.length }),
				'Invalid or expired sign-up verification token'
			)
		})
	})

	describe('deleteToken', () => {
		it('should delete the token and remove it from the user set', async () => {
			dbMock.get.mockResolvedValue('user-1')
			multiChainMock.exec.mockResolvedValue([1, 1])

			const result = await repository.deleteToken('token-1')

			expect(multiChainMock.del).toHaveBeenCalledWith(
				'sign_up_verification:token-1'
			)
			expect(multiChainMock.sRem).toHaveBeenCalledWith(
				'user_sign_up_verification_tokens:user-1',
				'token-1'
			)
			expect(result).toBe(true)
			expect(loggerMock.debug).toHaveBeenCalledWith(
				expect.objectContaining({ userId: 'user-1' }),
				'Sign-up verification token deleted'
			)
		})

		it('should return false when the token does not exist', async () => {
			dbMock.get.mockResolvedValue(null)

			const result = await repository.deleteToken('missing')

			expect(result).toBe(false)
			expect(dbMock.multi).not.toHaveBeenCalled()
		})

		it('should return false when the atomic delete partially fails', async () => {
			dbMock.get.mockResolvedValue('user-1')
			multiChainMock.exec.mockResolvedValue([0, 1])

			const result = await repository.deleteToken('token-1')

			expect(result).toBe(false)
		})
	})

	describe('deleteAllUserTokens', () => {
		it('should return 0 when the user has no tokens', async () => {
			dbMock.sMembers.mockResolvedValue([])

			const result = await repository.deleteAllUserTokens('user-1')

			expect(result).toBe(0)
			expect(dbMock.multi).not.toHaveBeenCalled()
		})

		it('should delete all token keys and the user set', async () => {
			dbMock.sMembers.mockResolvedValue(['token-a'])
			multiChainMock.exec.mockResolvedValue([2, 1])

			const result = await repository.deleteAllUserTokens('user-1')

			expect(multiChainMock.del).toHaveBeenCalledWith(
				'user_sign_up_verification_tokens:user-1'
			)
			expect(multiChainMock.del).toHaveBeenCalledWith(
				'sign_up_verification:token-a'
			)
			expect(result).toBe(1)
			expect(loggerMock.debug).toHaveBeenCalledWith(
				expect.objectContaining({ userId: 'user-1', tokensDeleted: 1 }),
				'All sign-up verification tokens deleted for user'
			)
		})
	})
})
