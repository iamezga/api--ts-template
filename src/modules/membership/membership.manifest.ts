import {
	defineModule,
	defineRepositoryBinding,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { MembershipRepository } from './repository/MembershipRepository'

export const membershipManifest = defineModule({
	key: 'membership',
	useCases: [],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.membership,
			provider: 'postgres',
			create: (client, container) =>
				new MembershipRepository(client, container)
		})
	]
})
