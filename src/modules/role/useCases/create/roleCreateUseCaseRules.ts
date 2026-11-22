import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

/**
 * @const roleCreateUseCaseRules
 * @description Defines the validation rules for the RoleCreateUseCase.
 * Validates role creation data including name uniqueness within organization and optional permission assignments.
 */
export const roleCreateUseCaseRules: UseCaseRules = {
	// Rules to validate `job.data` (payload)
	data: {
		organizationId: {
			type: 'uuid',
			empty: false
		},
		name: {
			type: 'string',
			empty: false,
			trim: true,
			min: 2,
			pattern: /^[a-zA-Z0-9_-]+$/ // Alphanumeric, underscores, and hyphens only
		},
		label: {
			type: 'string',
			empty: false,
			trim: true,
			min: 2
		},
		description: {
			type: 'string',
			optional: true
		},
		active: {
			type: 'boolean',
			optional: true,
			default: true
		},
		config: {
			type: 'object',
			optional: true,
			default: {}
		},
		permissionKeys: {
			type: 'array',
			optional: true,
			items: {
				type: 'string'
			}
		}
	}
}
