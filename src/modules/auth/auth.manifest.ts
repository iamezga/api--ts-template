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
import { AuthSendPasswordResetConfirmationEmailUseCase } from './useCases/sendPasswordResetConfirmationEmail/AuthSendPasswordResetConfirmationEmailUseCase'
import { AuthSendPasswordResetEmailUseCase } from './useCases/sendPasswordResetEmail/AuthSendPasswordResetEmailUseCase'
import { AuthSignupUseCase } from './useCases/signup/AuthSignupUseCase'
import { authSignupUseCaseRules } from './useCases/signup/authSignupUseCaseRules'
import { AuthVerifyEmailUseCase } from './useCases/verifyEmail/AuthVerifyEmailUseCase'
import { authVerifyEmailUseCaseRules } from './useCases/verifyEmail/authVerifyEmailUseCaseRules'
import { PasswordRecoveryTokenRepository } from './repository/PasswordRecoveryTokenRepository'
import { SignUpVerificationTokenRepository } from './repository/SignUpVerificationTokenRepository'

export const authManifest = defineModule({
	key: 'auth',
	useCases: [
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.login,
			handler: AuthLoginUseCase,
			rules: authLoginUseCaseRules,
			permission: 'auth.login',
			aliases: ['AuthLoginUseCase'],
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.logout,
			handler: AuthLogoutUseCase,
			rules: authLogoutUseCaseRules,
			permission: 'auth.logout',
			aliases: ['AuthLogoutUseCase'],
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.me,
			handler: AuthMeUseCase,
			rules: authMeUseCaseRules,
			aliases: ['AuthMeUseCase'],
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.passwordRecoveryRequest,
			handler: AuthPasswordRecoveryRequestUseCase,
			rules: authPasswordRecoveryRequestUseCaseRules,
			aliases: ['AuthPasswordRecoveryRequestUseCase'],
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.passwordRecoveryVerify,
			handler: AuthPasswordRecoveryVerifyUseCase,
			rules: authPasswordRecoveryVerifyUseCaseRules,
			aliases: ['AuthPasswordRecoveryVerifyUseCase'],
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.passwordReset,
			handler: AuthPasswordResetUseCase,
			rules: authPasswordResetUseCaseRules,
			aliases: ['AuthPasswordResetUseCase'],
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.sendPasswordResetEmail,
			handler: AuthSendPasswordResetEmailUseCase,
			rules: null,
			aliases: ['AuthSendPasswordResetEmailUseCase'],
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.sendPasswordResetConfirmationEmail,
			handler: AuthSendPasswordResetConfirmationEmailUseCase,
			rules: null,
			aliases: ['AuthSendPasswordResetConfirmationEmailUseCase'],
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.signup,
			handler: AuthSignupUseCase,
			rules: authSignupUseCaseRules,
			aliases: ['AuthSignupUseCase'],
			moduleKey: 'auth'
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.auth.verifyEmail,
			handler: AuthVerifyEmailUseCase,
			rules: authVerifyEmailUseCaseRules,
			aliases: ['AuthVerifyEmailUseCase'],
			moduleKey: 'auth'
		})
	],
	repositories: [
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
