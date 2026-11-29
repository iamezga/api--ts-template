import { UseCaseRules } from '@/types/useCase/UseCaseRulesInterface'

export const permissionUpdateUseCaseRules: UseCaseRules = {
	data: {
		id: { type: 'uuid' },
		key: { type: 'string', empty: false, trim: true, optional: true },
		label: { type: 'string', empty: false, trim: true, optional: true },
		description: { type: 'string', optional: true, nullable: true },
		scope: {
			type: 'enum',
			values: ['GLOBAL', 'MODULE', 'ORGANIZATION', 'USER', 'SYSTEM'],
			optional: true
		},
		moduleId: { type: 'uuid', optional: true, nullable: true },
		active: { type: 'boolean', optional: true },
		config: { type: 'object', optional: true, props: {}, strict: false }
	}
}
