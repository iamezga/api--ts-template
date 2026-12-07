import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const userInviteRevokeUseCaseRules: UseCaseRules = {
	data: {
		id: {
			type: 'string',
			empty: false
		}
	}
}
