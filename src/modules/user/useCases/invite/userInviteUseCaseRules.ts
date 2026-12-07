import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const userInviteUseCaseRules: UseCaseRules = {
	data: {
		email: {
			type: 'email',
			normalize: true
		},
		name: {
			type: 'string',
			empty: false,
			trim: true
		},
		surname: {
			type: 'string',
			empty: true,
			trim: true,
			optional: true
		}
	}
}
