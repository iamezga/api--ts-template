import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

/**
 * @const organizationCreateUseCaseRules
 * @description Defines the validation rules for the OrganizationCreateUseCase.
 * Validates organization creation data including name, slug uniqueness, and optional type/plan specifications.
 */
export const organizationCreateUseCaseRules: UseCaseRules = {
	// Rules to validate `job.data` (payload)
	data: {
		name: {
			type: 'string',
			empty: false,
			trim: true,
			min: 2
		},
		slug: {
			type: 'string',
			empty: false,
			trim: true,
			optional: true,
			pattern: /^[a-z0-9-]+$/ // Only lowercase letters, numbers, and hyphens
		},
		email: {
			type: 'email',
			optional: true
		},
		phone: {
			type: 'string',
			optional: true
		},
		address: {
			type: 'string',
			optional: true
		},
		timezone: {
			type: 'string',
			optional: true,
			default: 'UTC'
		},
		organizationType: {
			type: 'enum',
			values: ['personal', 'small', 'medium', 'enterprise'],
			optional: true
		},
		planType: {
			type: 'enum',
			values: ['free', 'starter', 'pro', 'enterprise'],
			optional: true
		},
		config: {
			type: 'object',
			optional: true,
			default: {}
		}
	}
}
