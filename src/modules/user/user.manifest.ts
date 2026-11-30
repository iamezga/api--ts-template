import {
	defineModule,
	defineRepositoryBinding,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { UserRepository } from './repository/UserRepository'

export const userManifest = defineModule({
	key: 'user',
	useCases: [],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.user,
			provider: 'postgres',
			create: (client, container) =>
				new UserRepository(client, container)
		})
	]
})
