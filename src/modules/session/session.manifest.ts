import {
	defineModule,
	defineRepositoryBinding,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { SessionRepository } from './repository/SessionRepository'

export const sessionManifest = defineModule({
	key: 'session',
	kind: 'infrastructure',
	consumes: [],
	useCases: [],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.session,
			provider: 'redis',
			create: (client, container) => new SessionRepository(client, container)
		})
	]
})
