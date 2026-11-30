import {
	defineModule,
	defineRepositoryBinding,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { PermissionRepository } from './repository/PermissionRepository'

export const permissionManifest = defineModule({
	key: 'permission',
	useCases: [],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.permission,
			provider: 'postgres',
			create: (client, container) =>
				new PermissionRepository(client, container)
		})
	]
})
