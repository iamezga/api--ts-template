import {
	defineModule,
	defineRepositoryBinding,
	defineUseCaseDescriptor,
	STABLE_REPOSITORY_IDS
} from '@/core/registry'
import { STABLE_USE_CASE_IDS } from '@/core/registry/stableIds'
import { OrganizationCreateUseCase } from './useCases/create/OrganizationCreateUseCase'
import { organizationCreateUseCaseRules } from './useCases/create/organizationCreateUseCaseRules'
import { OrganizationGetUseCase } from './useCases/get/OrganizationGetUseCase'
import { organizationGetUseCaseRules } from './useCases/get/organizationGetUseCaseRules'
import { OrganizationListUseCase } from './useCases/list/OrganizationListUseCase'
import { organizationListUseCaseRules } from './useCases/list/organizationListUseCaseRules'
import { OrganizationUpdateUseCase } from './useCases/update/OrganizationUpdateUseCase'
import { organizationUpdateUseCaseRules } from './useCases/update/organizationUpdateUseCaseRules'
import { OrganizationRepository } from './repository/OrganizationRepository'

export const organizationManifest = defineModule({
	key: 'organization',
	useCases: [
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.organization.create,
			handler: OrganizationCreateUseCase,
			rules: organizationCreateUseCaseRules,
			permission: 'organization.create',
			moduleKey: 'organization',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.organization.get,
			handler: OrganizationGetUseCase,
			rules: organizationGetUseCaseRules,
			permission: 'organization.get',
			moduleKey: 'organization',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.organization.list,
			handler: OrganizationListUseCase,
			rules: organizationListUseCaseRules,
			permission: 'organization.list',
			moduleKey: 'organization',
			tenantScoped: true
		}),
		defineUseCaseDescriptor({
			id: STABLE_USE_CASE_IDS.organization.update,
			handler: OrganizationUpdateUseCase,
			rules: organizationUpdateUseCaseRules,
			permission: 'organization.update',
			moduleKey: 'organization',
			tenantScoped: true
		})
	],
	repositories: [
		defineRepositoryBinding({
			key: STABLE_REPOSITORY_IDS.organization,
			provider: 'postgres',
			create: (client, container) =>
				new OrganizationRepository(client, container)
		})
	]
})
