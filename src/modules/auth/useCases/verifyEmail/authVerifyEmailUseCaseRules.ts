import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

/**
 * @const authVerifyEmailUseCaseRules
 * @description Defines the validation rules for the AuthVerifyEmailUseCase.
 * Validates email and verification token for email verification process.
 */
export const authVerifyEmailUseCaseRules: UseCaseRules = {
	// Rules to validate `job.data` (payload)
	data: {
		email: {
			type: 'email',
			normalize: true
		},
		token: {
			type: 'string',
			empty: false
		}
	}
}
