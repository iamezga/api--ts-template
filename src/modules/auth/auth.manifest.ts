import {
	defineModule,
	defineRepositoryBinding,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { PasswordRecoveryTokenRepository } from './repository/PasswordRecoveryTokenRepository'
import { SignUpVerificationTokenRepository } from './repository/SignUpVerificationTokenRepository'

export const authManifest = defineModule({
	key: 'auth',
	useCases: [],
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
