import {
	defineModule,
	defineRepositoryBinding,
	defineUseCaseDescriptor,
	STABLE_REPOSITORY_IDS,
	STABLE_USE_CASE_IDS
} from '@/core/registry'
import { AuthLoginUseCase } from './useCases/login/AuthLoginUseCase'
import { authLoginUseCaseRules } from './useCases/login/authLoginUseCaseRules'
import { AuthLogoutUseCase } from './useCases/logout/AuthLogoutUseCase'
import { authLogoutUseCaseRules } from './useCases/logout/authLogoutUseCaseRules'
import { AuthMeUseCase } from './useCases/me/AuthMeUseCase'
import { authMeUseCaseRules } from './useCases/me/authMeUseCaseRules'
import { AuthPasswordRecoveryRequestUseCase } from './useCases/passwordRecoveryRequest/AuthPasswordRecoveryRequestUseCase'
import { authPasswordRecoveryRequestUseCaseRules } from './useCases/passwordRecoveryRequest/authPasswordRecoveryRequestUseCaseRules'
import { AuthPasswordRecoveryVerifyUseCase } from './useCases/passwordRecoveryVerify/AuthPasswordRecoveryVerifyUseCase'
import { authPasswordRecoveryVerifyUseCaseRules } from './useCases/passwordRecoveryVerify/authPasswordRecoveryVerifyUseCaseRules'
import { AuthPasswordResetUseCase } from './useCases/passwordReset/AuthPasswordResetUseCase'
import { authPasswordResetUseCaseRules } from './useCases/passwordReset/authPasswordResetUseCaseRules'
import { AuthAcceptInviteUseCase } from './useCases/acceptInvite/AuthAcceptInviteUseCase'
import { authAcceptInviteUseCaseRules } from './useCases/acceptInvite/authAcceptInviteUseCaseRules'
import { AuthSendPasswordResetConfirmationEmailUseCase } from './useCases/sendPasswordResetConfirmationEmail/AuthSendPasswordResetConfirmationEmailUseCase'
import { AuthSendPasswordResetEmailUseCase } from './useCases/sendPasswordResetEmail/AuthSendPasswordResetEmailUseCase'
import { AuthSignupUseCase } from './useCases/signup/AuthSignupUseCase'
import { authSignupUseCaseRules } from './useCases/signup/authSignupUseCaseRules'
import { AuthVerifyEmailUseCase } from './useCases/verifyEmail/AuthVerifyEmailUseCase'
import { authVerifyEmailUseCaseRules } from './useCases/verifyEmail/authVerifyEmailUseCaseRules'
import { PasswordRecoveryTokenRepository } from './repository/PasswordRecoveryTokenRepository'
import { InviteTokenRepository } from './repository/InviteTokenRepository'
import { SignUpVerificationTokenRepository } from './repository/SignUpVerificationTokenRepository'

export const authManifest = defineModule({
	key: 'auth',
	useCases: [
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.login,
			handler: AuthLoginUseCase,
			rules: authLoginUseCaseRules,
			permission: 'auth.login',
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.logout,
			handler: AuthLogoutUseCase,
			rules: authLogoutUseCaseRules,
			permission: 'auth.logout',
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.me,
			handler: AuthMeUseCase,
			rules: authMeUseCaseRules,
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.passwordRecoveryRequest,
			handler: AuthPasswordRecoveryRequestUseCase,
			rules: authPasswordRecoveryRequestUseCaseRules,
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.passwordRecoveryVerify,
			handler: AuthPasswordRecoveryVerifyUseCase,
			rules: authPasswordRecoveryVerifyUseCaseRules,
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.passwordReset,
			handler: AuthPasswordResetUseCase,
			rules: authPasswordResetUseCaseRules,
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.acceptInvite,
			handler: AuthAcceptInviteUseCase,
			rules: authAcceptInviteUseCaseRules,
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.sendPasswordResetEmail,
			handler: AuthSendPasswordResetEmailUseCase,
			rules: { data: {} },
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.sendPasswordResetConfirmationEmail,
			handler: AuthSendPasswordResetConfirmationEmailUseCase,
			rules: { data: {} },
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.signup,
			handler: AuthSignupUseCase,
			rules: authSignupUseCaseRules,
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.verifyEmail,
			handler: AuthVerifyEmailUseCase,
			rules: authVerifyEmailUseCaseRules,
			moduleKey: 'auth'
		})
	],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.inviteToken,
			provider: 'redis',
			create: (client, container) =>
				new InviteTokenRepository(client, container)
		}),
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.passwordRecoveryToken,
			provider: 'redis',
			create: (client, container) =>
				new PasswordRecoveryTokenRepository(client, container)
		}),
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.signUpVerificationToken,
			provider: 'redis',
			create: (client, container) =>
				new SignUpVerificationTokenRepository(client, container)
		})
	]
})
