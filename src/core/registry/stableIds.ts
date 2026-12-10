export type StableUseCaseId = `${Lowercase<string>}.${Lowercase<string>}`

export type StableRepositoryId = string

export const STABLE_USE_CASE_IDS = {
	auth: {
		login: 'auth.login',
		logout: 'auth.logout',
		refresh: 'auth.refresh',
		me: 'auth.me',
		acceptInvite: 'auth.accept.invite',
		passwordChange: 'auth.password.change',
		sessionList: 'auth.session.list',
		sessionRevoke: 'auth.session.revoke',
		sessionRevokeOthers: 'auth.session.revoke.others',
		passwordRecoveryRequest: 'auth.password.recovery.request',
		passwordRecoveryVerify: 'auth.password.recovery.verify',
		passwordReset: 'auth.password.reset',
		signup: 'auth.signup',
		verifyEmail: 'auth.verify.email',
		sendPasswordResetEmail: 'auth.email.password.reset',
		sendPasswordResetConfirmationEmail: 'auth.email.password.reset.confirmation'
	},
	audit: {
		get: 'audit.get',
		list: 'audit.list'
	},
	billing: {
		checkout: 'billing.checkout',
		portal: 'billing.portal',
		plans: 'billing.plans',
		webhook: 'billing.webhook'
	},
	membership: {
		create: 'membership.create',
		get: 'membership.get',
		list: 'membership.list',
		select: 'membership.select',
		activateModule: 'membership.module.activate',
		deactivateModule: 'membership.module.deactivate'
	},
	module: {
		get: 'module.get',
		list: 'module.list'
	},
	organization: {
		create: 'organization.create',
		get: 'organization.get',
		list: 'organization.list',
		update: 'organization.update'
	},
	permission: {
		create: 'permission.create',
		delete: 'permission.delete',
		get: 'permission.get',
		list: 'permission.list',
		update: 'permission.update'
	},
	role: {
		create: 'role.create',
		get: 'role.get',
		list: 'role.list',
		update: 'role.update'
	},
	task: {
		create: 'task.create',
		delete: 'task.delete',
		get: 'task.get',
		list: 'task.list',
		update: 'task.update'
	},
	user: {
		create: 'user.create',
		delete: 'user.delete',
		get: 'user.get',
		list: 'user.list',
		update: 'user.update',
		invite: 'user.invite',
		inviteResend: 'user.invite.resend',
		inviteRevoke: 'user.invite.revoke',
		sendInviteEmail: 'user.email.invite',
		sendWelcomeEmail: 'user.email.welcome'
	}
} as const satisfies Record<string, Record<string, StableUseCaseId>>

export const STABLE_REPOSITORY_IDS = {
	audit: 'audit',
	billing: 'billing',
	inviteToken: 'inviteToken',
	membership: 'membership',
	module: 'module',
	organization: 'organization',
	passwordRecoveryToken: 'passwordRecoveryToken',
	permission: 'permission',
	role: 'role',
	saga: 'saga',
	session: 'session',
	signUpVerificationToken: 'signUpVerificationToken',
	task: 'task',
	user: 'user'
} as const satisfies Record<string, StableRepositoryId>
