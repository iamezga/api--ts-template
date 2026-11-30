import {
	defineModule,
	defineRepositoryBinding,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { RoleRepository } from './repository/RoleRepository'

export const roleManifest = defineModule({
	key: 'role',
	useCases: [],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.role,
			provider: 'postgres',
			create: (client, container) =>
				new RoleRepository(client, container)
		})
	]
})
