import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const roleUpdateUseCaseRules: UseCaseRules = {
	data: {
		id: {
			type: 'string',
			empty: false
		},
		name: {
			type: 'string',
			empty: false,
			trim: true,
			optional: true,
			pattern: /^[a-zA-Z0-9_-]+$/
		},
		label: {
			type: 'string',
			empty: false,
			trim: true,
			optional: true
		},
		description: {
			type: 'string',
			optional: true,
			nullable: true
		},
		active: {
			type: 'boolean',
			optional: true
		},
		config: {
			type: 'object',
			optional: true
		},
		permissionKeysToAdd: {
			type: 'array',
			optional: true,
			items: { type: 'string' }
		},
		permissionKeysToRemove: {
			type: 'array',
			optional: true,
			items: { type: 'string' }
		}
	}
}
