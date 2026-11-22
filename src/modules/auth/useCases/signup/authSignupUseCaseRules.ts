import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

/**
 * @const authSignupUseCaseRules
 * @description Defines the validation rules for the AuthSignupUseCase.
 * Validates user signup data including name, email, and password requirements.
 */
export const authSignupUseCaseRules: UseCaseRules = {
	// Rules to validate `job.data` (payload)
	data: {
		name: {
			type: 'string',
			empty: false,
			trim: true,
			min: 2
		},
		surname: {
			type: 'string',
			empty: true,
			trim: true,
			optional: true
		},
		email: {
			type: 'email',
			normalize: true
		},
		password: {
			type: 'password',
			min: 8
		}
	}
}
