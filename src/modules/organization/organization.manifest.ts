import {
	defineModule,
	defineRepositoryBinding,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { OrganizationRepository } from './repository/OrganizationRepository'

export const organizationManifest = defineModule({
	key: 'organization',
	useCases: [],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.organization,
			provider: 'postgres',
			create: (client, container) =>
				new OrganizationRepository(client, container)
		})
	]
})
