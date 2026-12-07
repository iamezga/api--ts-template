import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const userInviteResendUseCaseRules: UseCaseRules = {
	data: {
		id: {
			type: 'string',
			empty: false
		}
	}
}
