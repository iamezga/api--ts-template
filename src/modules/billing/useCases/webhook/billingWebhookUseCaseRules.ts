import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const billingWebhookUseCaseRules: UseCaseRules = {
	data: {
		rawBody: { type: 'string', min: 2 },
		signature: { type: 'string', empty: false }
	}
}
