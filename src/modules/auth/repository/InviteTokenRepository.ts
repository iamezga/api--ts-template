import { AppError, HttpStatusCode } from '@/errors'
import { DependencyContainer } from '@/types/core/dependencyContainer'
import { randomBytes } from 'node:crypto'
import { Logger } from 'pino'
import { RedisClientType } from 'redis'
import { InviteTokenRepositoryInterface } from '../entities/InviteTokenRepositoryInterface'

/**
 * @class InviteTokenRepository
 * @description Implements InviteTokenRepositoryInterface for Redis,
 * managing 7-day activation tokens for invited users.
 *
 * Storage Pattern:
 * - `invite:{token}` → userId (with TTL)
 * - `user_invite_tokens:{userId}` → Set<token> (for bulk deletion)
 */
export class InviteTokenRepository implements InviteTokenRepositoryInterface {
	private static readonly TOKEN_KEY_PREFIX = 'invite:'
	private static readonly USER_TOKENS_SET_PREFIX = 'user_invite_tokens:'
	private static readonly TOKEN_LENGTH_BYTES = 32

	private readonly logger: Logger

	constructor(
		readonly db: RedisClientType,
		container: DependencyContainer
	) {
		this.logger = container.logger
		this.logger.debug('Repository initialized: inviteToken')
	}

	private getTokenKey(token: string): string {
		return InviteTokenRepository.TOKEN_KEY_PREFIX + token
	}

	private getUserTokensSetKey(userId: string): string {
		return InviteTokenRepository.USER_TOKENS_SET_PREFIX + userId
	}

	async createToken(userId: string, expiresInSeconds: number): Promise<string> {
		const token = randomBytes(
			InviteTokenRepository.TOKEN_LENGTH_BYTES
		).toString('hex')

		const tokenKey = this.getTokenKey(token)
		const userTokensSetKey = this.getUserTokensSetKey(userId)

		const result = await this.db
			.multi()
			.sAdd(userTokensSetKey, token)
			.setEx(tokenKey, expiresInSeconds, userId)
			.exec()

		const [sAddResult, setExResult] = result as unknown as [number, string]

		if (sAddResult && setExResult === 'OK') {
			this.logger.debug(
				{ userId, tokenLength: token.length },
				'Invite token created'
			)
			return token
		}

		throw new AppError(
			'Failed to create invite token',
			HttpStatusCode.INTERNAL_SERVER_ERROR
		)
	}

	async verifyAndGetUserId(token: string): Promise<string | null> {
		const tokenKey = this.getTokenKey(token)
		const userId = await this.db.get(tokenKey)

		if (!userId) {
			this.logger.debug(
				{ tokenLength: token.length },
				'Invalid or expired invite token'
			)
			return null
		}

		return userId
	}

	async deleteToken(token: string): Promise<boolean> {
		const tokenKey = this.getTokenKey(token)
		const userId = await this.db.get(tokenKey)

		if (!userId) {
			return false
		}

		const userTokensSetKey = this.getUserTokensSetKey(userId)
		const result = await this.db
			.multi()
			.del(tokenKey)
			.sRem(userTokensSetKey, token)
			.exec()

		const [delResult, sRemResult] = result as unknown as [number, number]

		if (delResult === 1 && sRemResult === 1) {
			this.logger.debug(
				{ userId, tokenLength: token.length },
				'Invite token deleted'
			)
			return true
		}

		return false
	}

	async deleteAllUserTokens(userId: string): Promise<number> {
		const userTokensSetKey = this.getUserTokensSetKey(userId)
		const tokens = await this.db.sMembers(userTokensSetKey)

		if (tokens.length === 0) {
			return 0
		}

		const pipeline = this.db.multi()
		pipeline.del(userTokensSetKey)

		for (const token of tokens) {
			pipeline.del(this.getTokenKey(token))
		}

		await pipeline.exec()

		this.logger.debug(
			{ userId, tokensDeleted: tokens.length },
			'All invite tokens deleted for user'
		)

		return tokens.length
	}
}
