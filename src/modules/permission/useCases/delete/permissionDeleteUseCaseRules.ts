import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const permissionDeleteUseCaseRules: UseCaseRules = {
	data: { id: { type: 'uuid' } }
}
