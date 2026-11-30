/**
 * @interface SignupVerificationTokenRepositoryInterface
 * @description Contract for sign-up verification token storage operations.
 *
 * Sign-up verification tokens are temporary, one-time-use artifacts that allow
 * unauthenticated users to verify their email during sign-up.
 *
 * Unlike sessions, sign-up verification tokens:
 * - Are not tied to a session or membership
 * - Expire after 15 minutes
 * - Are deleted after use (one-time only)
 * - Store only userId (minimal metadata)
 */
export interface SignupVerificationTokenRepositoryInterface {
	/**
	 * Create a sign-up verification token for a user.
	 * @param userId User ID associated with the token
	 * @param expiresInSeconds Token expiration time in seconds
	 * @returns The generated sign-up verification token
	 */
	createToken(userId: string, expiresInSeconds?: number): Promise<string>

	/**
	 * Verify token existence and retrieve associated user ID.
	 * @param token The sign-up verification token to verify
	 * @returns User ID if token is valid, null if invalid or expired
	 */
	verifyAndGetUserId(token: string): Promise<string | null>

	/**
	 * Delete a sign-up verification token (one-time use enforcement).
	 * @param token The token to delete
	 * @returns True if token was deleted, false if it didn't exist
	 */
	deleteToken(token: string): Promise<boolean>

	/**
	 * Delete all sign-up verification tokens for a user (e.g., after successful sign-up).
	 * @param userId The user whose tokens should be deleted
	 * @returns Number of tokens deleted
	 */
	deleteAllUserTokens(userId: string): Promise<number>
}
