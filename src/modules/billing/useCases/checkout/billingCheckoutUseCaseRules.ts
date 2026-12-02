import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const billingCheckoutUseCaseRules: UseCaseRules = {
	data: {
		planKey: { type: 'string', empty: false, trim: true }
	}
}
