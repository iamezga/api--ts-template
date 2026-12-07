import { vi } from 'vitest'
import { RedisClientType } from 'redis'
import {
	createContainerMock,
	createLoggerMock
} from '../../../test-utils/mocks'
import { InviteTokenRepository } from './InviteTokenRepository'

describe('InviteTokenRepository', () => {
	let repository: InviteTokenRepository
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

		repository = new InviteTokenRepository(
			dbMock as unknown as RedisClientType,
			containerMock
		)
	})

	it('should initialize repository and log debug', () => {
		expect(loggerMock.debug).toHaveBeenCalledWith(
			'Repository initialized: inviteToken'
		)
	})

	describe('createToken', () => {
		it('should create a token and store it atomically', async () => {
			multiChainMock.exec.mockResolvedValue([1, 'OK'])

			const token = await repository.createToken('user-1', 604800)

			expect(token).toMatch(/^[0-9a-f]{64}$/)
			expect(multiChainMock.sAdd).toHaveBeenCalledWith(
				'user_invite_tokens:user-1',
				token
			)
			expect(multiChainMock.setEx).toHaveBeenCalledWith(
				`invite:${token}`,
				604800,
				'user-1'
			)
			expect(loggerMock.debug).toHaveBeenCalledWith(
				expect.objectContaining({ userId: 'user-1' }),
				'Invite token created'
			)
		})

		it('should throw when sAdd fails', async () => {
			multiChainMock.exec.mockResolvedValue([0, 'OK'])

			await expect(repository.createToken('user-1', 604800)).rejects.toThrow(
				'Failed to create invite token'
			)
		})

		it('should throw when setEx does not return OK', async () => {
			multiChainMock.exec.mockResolvedValue([1, 'NO'])

			await expect(repository.createToken('user-1', 604800)).rejects.toThrow(
				'Failed to create invite token'
			)
		})
	})

	describe('verifyAndGetUserId', () => {
		it('should return the user id for a valid token', async () => {
			dbMock.get.mockResolvedValue('user-1')

			const result = await repository.verifyAndGetUserId('token-1')

			expect(dbMock.get).toHaveBeenCalledWith('invite:token-1')
			expect(result).toBe('user-1')
		})

		it('should return null for an invalid or expired token', async () => {
			dbMock.get.mockResolvedValue(null)

			const result = await repository.verifyAndGetUserId('bad-token')

			expect(result).toBeNull()
			expect(loggerMock.debug).toHaveBeenCalledWith(
				expect.objectContaining({ tokenLength: 'bad-token'.length }),
				'Invalid or expired invite token'
			)
		})
	})

	describe('deleteToken', () => {
		it('should delete the token and remove it from the user set', async () => {
			dbMock.get.mockResolvedValue('user-1')
			multiChainMock.exec.mockResolvedValue([1, 1])

			const result = await repository.deleteToken('token-1')

			expect(multiChainMock.del).toHaveBeenCalledWith('invite:token-1')
			expect(multiChainMock.sRem).toHaveBeenCalledWith(
				'user_invite_tokens:user-1',
				'token-1'
			)
			expect(result).toBe(true)
			expect(loggerMock.debug).toHaveBeenCalledWith(
				expect.objectContaining({ userId: 'user-1' }),
				'Invite token deleted'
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
			multiChainMock.exec.mockResolvedValue([1, 0])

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
			dbMock.sMembers.mockResolvedValue(['token-a', 'token-b'])
			multiChainMock.exec.mockResolvedValue([3, 1, 1])

			const result = await repository.deleteAllUserTokens('user-1')

			expect(multiChainMock.del).toHaveBeenCalledWith(
				'user_invite_tokens:user-1'
			)
			expect(multiChainMock.del).toHaveBeenCalledWith('invite:token-a')
			expect(multiChainMock.del).toHaveBeenCalledWith('invite:token-b')
			expect(result).toBe(2)
			expect(loggerMock.debug).toHaveBeenCalledWith(
				expect.objectContaining({ userId: 'user-1', tokensDeleted: 2 }),
				'All invite tokens deleted for user'
			)
		})
	})
})
