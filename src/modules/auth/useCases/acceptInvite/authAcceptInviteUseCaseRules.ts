import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const authAcceptInviteUseCaseRules: UseCaseRules = {
	data: {
		token: {
			type: 'string',
			empty: false,
			min: 64,
			max: 64,
			messages: {
				required: 'Invite token is required',
				string: 'Token must be a string',
				stringEmpty: 'Token cannot be empty',
				stringMin: 'Invalid token format',
				stringMax: 'Invalid token format'
			}
		},
		password: { type: 'password' }
	}
}
