import {
	defineModule,
	defineRepositoryBinding,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { MongoAuditRepository } from './repository/MongoAuditRepository'
import { PostgresAuditRepository } from './repository/PostgresAuditRepository'

export const auditManifest = defineModule({
	key: 'audit',
	useCases: [],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.audit,
			provider: 'mongo',
			create: (client, container) =>
				new MongoAuditRepository(client, container)
		}),
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.audit,
			provider: 'postgres',
			create: (client, container) =>
				new PostgresAuditRepository(client, container)
		})
	]
})
