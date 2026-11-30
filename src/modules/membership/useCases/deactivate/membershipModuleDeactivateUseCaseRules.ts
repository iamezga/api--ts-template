import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const membershipModuleDeactivateUseCaseRules: UseCaseRules = {
	data: {
		id: { type: 'uuid', empty: false },
		moduleId: { type: 'uuid', empty: false }
	}
}
