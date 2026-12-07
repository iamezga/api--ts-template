/**
 * @interface InviteTokenRepositoryInterface
 * @description Contract for invite token storage operations.
 *
 * Invite tokens are temporary, one-time-use artifacts that allow
 * invited users to activate their account and set a password.
 *
 * Invite tokens:
 * - Are deleted after use (one-time only)
 * - Store only userId (minimal metadata)
 */

/**
 * Invite token lifetime: 7 days. Single source of truth shared by the
 * invite producers (UserInviteUseCase, UserInviteResendUseCase) and the
 * saga reconciler — never duplicate this value.
 */
export const INVITE_TOKEN_TTL_SECONDS = 604_800

export interface InviteTokenRepositoryInterface {
	/**
	 * Create an invite token for a user.
	 * @param userId User ID associated with the token
	 * @param expiresInSeconds Token expiration time in seconds
	 * @returns The generated invite token
	 */
	createToken(userId: string, expiresInSeconds: number): Promise<string>

	/**
	 * Verify token existence and retrieve the associated user ID.
	 * @param token The invite token to verify
	 * @returns User ID if token is valid, null if invalid or expired
	 */
	verifyAndGetUserId(token: string): Promise<string | null>

	/**
	 * Delete an invite token (one-time use enforcement).
	 * @param token The invite token to delete
	 * @returns True if token was deleted, false if it did not exist
	 */
	deleteToken(token: string): Promise<boolean>

	/**
	 * Delete all invite tokens for a user.
	 * @param userId The user whose tokens should be deleted
	 * @returns Number of tokens deleted
	 */
	deleteAllUserTokens(userId: string): Promise<number>
}
