/**
 * Stable identifiers shared by saga producers (use cases) and the
 * SagaReconcileJob consumer. Step names and saga types are persisted in
 * Postgres, so they must never change once released — rename = new saga
 * type/version suffix instead.
 */

export const SAGA_TYPES = {
	authSignup: 'auth.signup.v1',
	authPasswordReset: 'auth.passwordReset.v1',
	userInvite: 'user.invite.v1',
	userInviteAccept: 'user.invite.accept.v1'
} as const

export const SIGNUP_STEP_NAMES = {
	createUser: 'createUser',
	createVerificationToken: 'createVerificationToken',
	dispatchWelcomeEmail: 'dispatchWelcomeEmail'
} as const

export const PASSWORD_RESET_STEP_NAMES = {
	updatePassword: 'updatePassword',
	consumeRecoveryTokens: 'consumeRecoveryTokens',
	revokeSessions: 'revokeSessions',
	sendConfirmation: 'sendConfirmation'
} as const

export const USER_INVITE_STEP_NAMES = {
	createUser: 'createUser',
	createInviteToken: 'createInviteToken',
	dispatchInviteEmail: 'dispatchInviteEmail'
} as const

export const USER_INVITE_ACCEPT_STEP_NAMES = {
	activateUser: 'activateUser',
	consumeInviteTokens: 'consumeInviteTokens',
	sendWelcomeEmail: 'sendWelcomeEmail'
} as const

export const COMPENSATION_TYPES = {
	hardDeleteUser: 'hardDeleteUser'
} as const
