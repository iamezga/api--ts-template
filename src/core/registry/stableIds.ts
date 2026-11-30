export type StableUseCaseId = `${Lowercase<string>}.${Lowercase<string>}`

export type StableRepositoryId = string

export const STABLE_USE_CASE_IDS = {
	auth: {
		login: 'auth.login',
		logout: 'auth.logout',
		me: 'auth.me',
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
	user: {
		create: 'user.create',
		delete: 'user.delete',
		get: 'user.get',
		list: 'user.list',
		update: 'user.update',
		sendWelcomeEmail: 'user.email.welcome'
	}
} as const satisfies Record<string, Record<string, StableUseCaseId>>

export const STABLE_REPOSITORY_IDS = {
	audit: 'audit',
	membership: 'membership',
	module: 'module',
	organization: 'organization',
	passwordRecoveryToken: 'passwordRecoveryToken',
	permission: 'permission',
	role: 'role',
	session: 'session',
	signUpVerificationToken: 'signUpVerificationToken',
	user: 'user'
} as const satisfies Record<string, StableRepositoryId>

export const LEGACY_USE_CASE_ALIASES = {
	AuthLoginUseCase: 'auth.login',
	AuthLogoutUseCase: 'auth.logout',
	AuthMeUseCase: 'auth.me',
	AuthPasswordRecoveryRequestUseCase: 'auth.password.recovery.request',
	AuthPasswordRecoveryVerifyUseCase: 'auth.password.recovery.verify',
	AuthPasswordResetUseCase: 'auth.password.reset',
	AuthSendPasswordResetConfirmationEmailUseCase:
		'auth.email.password.reset.confirmation',
	AuthSendPasswordResetEmailUseCase: 'auth.email.password.reset',
	AuthSignupUseCase: 'auth.signup',
	AuthVerifyEmailUseCase: 'auth.verify.email',
	AuditGetUseCase: 'audit.get',
	AuditListUseCase: 'audit.list',
	MembershipCreateUseCase: 'membership.create',
	MembershipGetUseCase: 'membership.get',
	MembershipListUseCase: 'membership.list',
	MembershipSelectUseCase: 'membership.select',
	MembershipModuleActivateUseCase: 'membership.module.activate',
	MembershipModuleDeactivateUseCase: 'membership.module.deactivate',
	ModuleGetUseCase: 'module.get',
	ModuleListUseCase: 'module.list',
	OrganizationCreateUseCase: 'organization.create',
	OrganizationGetUseCase: 'organization.get',
	OrganizationListUseCase: 'organization.list',
	OrganizationUpdateUseCase: 'organization.update',
	PermissionCreateUseCase: 'permission.create',
	PermissionDeleteUseCase: 'permission.delete',
	PermissionGetUseCase: 'permission.get',
	PermissionListUseCase: 'permission.list',
	PermissionUpdateUseCase: 'permission.update',
	RoleCreateUseCase: 'role.create',
	RoleGetUseCase: 'role.get',
	RoleListUseCase: 'role.list',
	RoleUpdateUseCase: 'role.update',
	UserCreateUseCase: 'user.create',
	UserDeleteUseCase: 'user.delete',
	UserGetUseCase: 'user.get',
	UserListUseCase: 'user.list',
	UserSendWelcomeEmailUseCase: 'user.email.welcome',
	UserUpdateUseCase: 'user.update'
} as const satisfies Record<string, StableUseCaseId>
