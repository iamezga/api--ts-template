import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const membershipGetUseCaseRules: UseCaseRules = {
	data: {
		id: {
			type: 'string',
			empty: false
		}
	}
}
